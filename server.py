import os
import sys
import re
import time
import random
import datetime
import threading
import subprocess
import uvicorn
import requests
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from pydantic import BaseModel
from dotenv import load_dotenv
from youtube_transcript_api import YouTubeTranscriptApi
from deep_translator import GoogleTranslator

# Load environmental variables from .env
load_dotenv()

app = FastAPI(title="Transcribe Pro API")

# Configure CORS to allow seamless API calls between dev ports
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize Gemini SDK client lazily
ai_client = None

def get_gemini_client():
    global ai_client
    if ai_client is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key or api_key == "YOUR_GEMINI_API_KEY_HERE" or api_key == "MY_GEMINI_API_KEY":
            raise ValueError("GEMINI_API_KEY environment variable is not set. Please configure it in your secrets.")
        
        from google import genai
        ai_client = genai.Client(
            api_key=api_key,
            http_options={"headers": {"User-Agent": "aistudio-build"}}
        )
    return ai_client

# Define Pydantic models for request / response schema structure
class TranscribeRequest(BaseModel):
    url: str

class GeminiSchema(BaseModel):
    title: str
    duration: str
    speaker: str
    summary: str
    takeaways: List[str]
    actionItems: List[str]

class ActionItem(BaseModel):
    text: str
    completed: bool = False

class TranscriptionResult(BaseModel):
    id: str
    title: str
    youtubeUrl: str
    duration: str
    date: str
    thumbnailUrl: str
    status: str = "COMPLETED"
    speaker: str
    isFavorite: bool = False
    summary: str
    takeaways: List[str]
    actionItems: List[ActionItem]

def get_youtube_info(url: str):
    # Match standard formats:
    # https://www.youtube.com/watch?v=dQw4w9WgXcQ
    # https://youtu.be/dQw4w9WgXcQ
    reg_exp = r"^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*"
    match = re.match(reg_exp, url)
    video_id = match.group(2) if (match and len(match.group(2)) == 11) else None

    if video_id:
        return {
            "id": f"{video_id}_{int(time.time() * 1000)}_{random.randint(0, 999)}",
            "thumbnailUrl": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg"
        }
    
    # Fallback developer/tech images matching server.ts
    sample_ids = [
        "AB6AXuA1zCr1h_N3-yYWOBcdoyyUlAJ7WB-y8wkKXKBonaw3WpJFLQR_wpG2kV69ivm5yows8cuGerAG7uZQzwwqj6ug-3Xv96uI0medZabPXNhIGQQ85rj8hhZAOCJb32MCi4zKIdBuvTnmdmEQE5xI1ZXUboPAbSnFAhaNIFVyE-3wIp2IOWFcg4311sZtEaKYYmUM3NCAxQhVcaBrqS1l-eehi9i9ctCoSDsF8lWkcIfwmxo7vHFSSx9EyvbNR62PCuGejaMq5RCA5zA",
        "AB6AXuAhnlQQ6lGUULmzyaNb4AEW_BiN6TKvV4WiIm2AJ1aDckSDrRERFIM9CJALXTByKluTDUQc5Q44xAInqDWtwosKdpLPW_jepiIRD0vcYKPEtqDWut0FpnWYuDTZaZ_B2p-CqYwiF2KOufS4lfE3vc19IN-MjmJtPloWO9DyrojT_KL0IKi2sD7uZ2dO7SIqnfWb2ljo1ofDUIqxjv2jx4xL9DRxAgNBD-o6-5xZ6epsgfQ_eICf6C9gIhe6di5hIWy0dJvNFShqvuw",
        "AB6AXuCGJ_Sjq0ozqkQsRR_4GRrZ-UDk7esSNVvvPEHvU7Hpgj69u94y9sXbKMB8vNiIl0iCY6N2oDphQ9eMIy_Ro0BEbGbTXgVCFJKY-KM6_Vz0YMtRZGVLK2cGAm4gSr3f1qz4f-_OTjvGDSkCmaR72rltCybw0tCSlM0R9DhVXRoYXR3hZ1Op8ii0wdXQX6gMBridNyvOM8XSipf19TvJTGJyMMGY6bAqpai5XQHmlBNDORbnT-H6mnzjXif6kBynoQq0_qc0bkSMLEc"
    ]
    random_img_hash = random.choice(sample_ids)
    return {
        "id": f"custom_{random.randint(0, 100000)}",
        "thumbnailUrl": f"https://lh3.googleusercontent.com/aida-public/{random_img_hash}"
    }

def translate_to_english(text: str) -> str:
    try:
        translator = GoogleTranslator(source='auto', target='en')
        # Split text into chunks of 4000 characters to respect Google Translate limits
        chunk_size = 4000
        chunks = [text[i:i+chunk_size] for i in range(0, len(text), chunk_size)]
        translated_chunks = []
        for chunk in chunks:
            translated = translator.translate(chunk)
            if translated:
                translated_chunks.append(translated)
        return " ".join(translated_chunks) if translated_chunks else text
    except Exception as e:
        print(f"[Translation Error] Failed to translate: {str(e)}")
        return text

def generate_extractive_summary(text: str):
    # 1. Clean and split into sentences, adapting to auto-generated captions with no punctuation
    has_punctuation = len(re.findall(r'[.!?]', text)) > 3
    if has_punctuation:
        sentences = re.split(r'(?<!\w\.\w.)(?<![A-Z][a-z]\.)(?<=\.|\?)\s', text)
    else:
        # Split by words and chunk into groups of 18 words to synthesize readable sentences
        raw_words = text.split()
        sentences = []
        chunk_size = 18
        for idx in range(0, len(raw_words), chunk_size):
            chunk = raw_words[idx:idx + chunk_size]
            sent_str = " ".join(chunk)
            if sent_str:
                # Capitalize and append period to make it a natural sentence block
                sent_str = sent_str[0].upper() + sent_str[1:] + "."
                sentences.append(sent_str)
                
    sentences = [s.strip() for s in sentences if len(s.strip()) > 10]
    
    # Safeguard for extremely short caption tracks
    if len(sentences) < 3:
        combined = " ".join(sentences) if sentences else "This video transcript contains brief dialogue."
        return {
            "summary": f"{combined}\n\nThis summary was generated from the video's caption feed.",
            "takeaways": [s.rstrip(".") + "." for s in sentences] if sentences else ["No key takeaways could be extracted."],
            "actionItems": ["Review video for further instructions."]
        }

    # 2. Stopwords list
    stopwords = {
        "the", "and", "a", "of", "to", "in", "is", "that", "it", "for", "on", "with", "as", "at", "by", 
        "an", "be", "this", "are", "from", "i", "you", "he", "she", "they", "we", "us", "them", "my", 
        "your", "his", "her", "its", "our", "their", "but", "or", "so", "if", "because", "about", 
        "into", "through", "after", "before", "during", "who", "which", "what", "where", "when", 
        "how", "why", "all", "any", "both", "each", "few", "more", "most", "other", "some", "such", 
        "no", "nor", "not", "only", "own", "same", "than", "too", "very", "can", "will", "just", 
        "should", "would", "could", "has", "have", "had", "do", "does", "did", "was", "were", "been"
    }
    
    words = re.findall(r'\b[a-zA-Z]{3,}\b', text.lower())
    word_freq = {}
    for word in words:
        if word not in stopwords:
            word_freq[word] = word_freq.get(word, 0) + 1
            
    if not word_freq:
        word_freq = {"video": 1, "transcript": 1}

    max_freq = max(word_freq.values())
    for word in word_freq:
        word_freq[word] = word_freq[word] / max_freq

    # 3. Score sentences based on word frequency
    sentence_scores = {}
    for i, sentence in enumerate(sentences):
        score = 0
        words_in_sent = re.findall(r'\b[a-zA-Z]{3,}\b', sentence.lower())
        for word in words_in_sent:
            if word in word_freq:
                score += word_freq[word]
        sentence_scores[i] = score / max(1, len(words_in_sent))

    sorted_sent_indices = sorted(sentence_scores, key=sentence_scores.get, reverse=True)

    # 4. Synthesize chronological 2-paragraph overview
    summary_size = min(5, len(sentences))
    top_summary_indices = sorted(sorted_sent_indices[:summary_size])
    summary_sentences = [sentences[idx] for idx in top_summary_indices]
    
    mid = len(summary_sentences) // 2
    para1 = " ".join(summary_sentences[:mid])
    para2 = " ".join(summary_sentences[mid:])
    summary_text = f"{para1}\n\n{para2}"

    # 5. Extract Takeaways (top 3 not in summary)
    takeaway_indices = []
    for idx in sorted_sent_indices:
        if idx not in top_summary_indices:
            takeaway_indices.append(idx)
            if len(takeaway_indices) == 3:
                break
    
    if len(takeaway_indices) < 3:
        takeaway_indices = sorted_sent_indices[:3]
        
    takeaways = [sentences[idx].rstrip(".") + "." for idx in sorted(takeaway_indices)]

    # 6. Extract Action items
    action_keywords = ["should", "must", "need to", "try to", "important to", "ensure", "focus on", "create", "implement", "analyze", "test"]
    action_sentences = []
    for sentence in sentences:
        if any(kw in sentence.lower() for kw in action_keywords):
            clean_act = sentence.strip()
            if len(clean_act) > 120:
                clean_act = clean_act[:117] + "..."
            if clean_act not in action_sentences:
                action_sentences.append(clean_act)
            if len(action_sentences) == 4:
                break
                
    if len(action_sentences) < 3:
        for idx in sorted_sent_indices:
            sent = sentences[idx].strip()
            if sent not in action_sentences and idx not in top_summary_indices and idx not in takeaway_indices:
                if len(sent) > 120:
                    sent = sent[:117] + "..."
                action_sentences.append(sent)
                if len(action_sentences) == 3:
                    break
                    
    action_items = []
    for item in action_sentences:
        clean = re.sub(r'^(should|must|need to|you should|we should|ensure to|ensure|try to)\s+', '', item, flags=re.IGNORECASE)
        clean = clean[0].upper() + clean[1:] if len(clean) > 0 else "Review transcript section"
        action_items.append(clean)
    
    return {
        "summary": summary_text,
        "takeaways": takeaways,
        "actionItems": action_items
    }

@app.post("/api/transcribe", response_model=TranscriptionResult)
async def transcribe_video(payload: TranscribeRequest):
    url = payload.url
    if not url or not isinstance(url, str):
        raise HTTPException(status_code=400, detail="Please provide a valid YouTube URL.")

    info = get_youtube_info(url)
    
    try:
        # Extract YouTube Video ID
        reg_exp = r"^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*"
        match = re.match(reg_exp, url)
        video_id = match.group(2) if (match and len(match.group(2)) == 11) else None
        
        if not video_id:
            raise ValueError("Could not extract a valid YouTube video ID.")

        # 1. Fetch Subtitles/Transcript (with auto-translation for non-English captions)
        transcript_api = YouTubeTranscriptApi()
        available_transcripts = transcript_api.list(video_id)
        
        try:
            # Try finding English first (either manual or auto-generated)
            transcript = available_transcripts.find_transcript(["en"])
            is_english = True
        except Exception:
            # Fallback to the first available subtitle language track
            transcript = next(iter(available_transcripts))
            is_english = False
            
        transcript_list = transcript.fetch()
        raw_text = " ".join([entry.text for entry in transcript_list])
        
        # Translate to English if the captions are in another language
        if not is_english:
            print(f"[Translation Active] Translating {transcript.language} ({transcript.language_code}) transcript to English...")
            full_text = translate_to_english(raw_text)
        else:
            full_text = raw_text
        
        # 2. Fetch Video Metadata via Public keyless YouTube oEmbed API
        title = "YouTube Video Summary"
        speaker = "Presenter"
        duration = "10:00"
        
        try:
            oembed_url = f"https://www.youtube.com/oembed?url={url}&format=json"
            res = requests.get(oembed_url, timeout=5)
            if res.status_code == 200:
                metadata = res.json()
                title = metadata.get("title", title)
                speaker = metadata.get("author_name", speaker)
        except Exception as o_err:
            print(f"[oEmbed Warn] Failed to fetch oEmbed details: {str(o_err)}")

        # 3. Calculate estimated duration from subtitle timeline
        if transcript_list:
            last_entry = transcript_list[-1]
            total_seconds = int(last_entry.start + last_entry.duration)
            minutes = total_seconds // 60
            seconds = total_seconds % 60
            duration = f"{minutes:02d}:{seconds:02d}"

        # 4. Generate structured summaries, takeaways, and actions via extractive ranking
        summary_data = generate_extractive_summary(full_text)

        now = datetime.datetime.now()
        date_str = f"{now.strftime('%b')} {now.day}, {now.year}"

        return TranscriptionResult(
            id=info["id"],
            title=title,
            youtubeUrl=url,
            duration=duration,
            date=date_str,
            thumbnailUrl=info["thumbnailUrl"],
            speaker=speaker,
            summary=summary_data["summary"],
            takeaways=summary_data["takeaways"],
            actionItems=[]
        )

    except Exception as e:
        # Fallback Offline Synthesis Mode
        print(f"[Offline Synthesis Mode Active] Generating 'Not available right now' fallback. Error: {str(e)}")
        
        # Retrieve the real video title and speaker via public keyless oEmbed so the card remains correct
        title = "YouTube Video Summary"
        speaker = "Presenter"
        duration = "10:00"
        
        try:
            oembed_url = f"https://www.youtube.com/oembed?url={url}&format=json"
            res = requests.get(oembed_url, timeout=5)
            if res.status_code == 200:
                metadata = res.json()
                title = metadata.get("title", title)
                speaker = metadata.get("author_name", speaker)
        except Exception as o_err:
            print(f"[oEmbed Warn] Failed to fetch oEmbed details in fallback: {str(o_err)}")

        now = datetime.datetime.now()
        date_str = f"{now.strftime('%b')} {now.day}, {now.year}"

        return TranscriptionResult(
            id=info["id"],
            title=title,
            youtubeUrl=url,
            duration=duration,
            date=date_str,
            thumbnailUrl=info["thumbnailUrl"],
            speaker=speaker,
            summary="Not available right now.",
            takeaways=["Key takeaways are not available for this video."],
            actionItems=[]
        )

# Production Static File Handling & catch-all index routing
dist_path = os.path.join(os.getcwd(), "dist")
if os.path.exists(dist_path) and os.environ.get("NODE_ENV") == "production":
    from fastapi.staticfiles import StaticFiles
    
    print(f"Production static serving enabled for: {dist_path}")
    
    # Mount main assets folder if exists
    assets_path = os.path.join(dist_path, "assets")
    if os.path.exists(assets_path):
        app.mount("/assets", StaticFiles(directory=assets_path), name="assets")
    
    # Catch-all handler to serve index.html for Single Page App routing
    @app.exception_handler(404)
    async def custom_404_handler(request: Request, exc: Exception):
        if not request.url.path.startswith("/api"):
            index_file = os.path.join(dist_path, "index.html")
            if os.path.exists(index_file):
                return FileResponse(index_file)
        return JSONResponse(status_code=404, content={"message": "Not Found"})

    # Mount remaining root files at / (must be registered last so it doesn't block APIs)
    app.mount("/", StaticFiles(directory=dist_path, html=True), name="frontend")


def run_backend():
    uvicorn.run("server:app", host="127.0.0.1", port=8000, log_level="info")

if __name__ == "__main__":
    node_env = os.environ.get("NODE_ENV", "development")
    if node_env == "production":
        port = int(os.environ.get("PORT", 3000))
        print(f"Starting FastAPI production server on port {port}")
        uvicorn.run("server:app", host="0.0.0.0", port=port)
    else:
        print("Starting development FastAPI backend on http://127.0.0.1:8000")
        backend_thread = threading.Thread(target=run_backend, daemon=True)
        backend_thread.start()
        
        # Allow backend server a moment to spin up
        time.sleep(1.0)
        
        print("Starting Vite development server on http://localhost:3000")
        try:
            # Launch npx vite on port 3000 as a subprocess
            vite_proc = subprocess.Popen(["npx", "vite", "--port", "3000"])
            vite_proc.wait()
        except KeyboardInterrupt:
            print("\nShutting down dev environments programmatically...")
            if 'vite_proc' in locals():
                vite_proc.terminate()
                vite_proc.wait()
            sys.exit(0)
