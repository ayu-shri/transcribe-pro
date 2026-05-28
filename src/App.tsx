/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { jsPDF } from "jspdf";
import {
  Settings,
  Link as LinkIcon,
  Search,
  Hourglass,
  Sparkles,
  Shield,
  ArrowLeft,
  Share2,
  Copy,
  LayoutDashboard,
  Video,
  History as HistoryIcon,
  Trash2,
  Star,
  CheckCircle,
  FileText,
  Check,
  Plus,
  Play,
  Download
} from "lucide-react";
import { INITIAL_TRANSCRIPTIONS } from "./initialData";
import { Transcription, ActionItem } from "./types";

export default function App() {
  // Application states
  const [transcriptions, setTranscriptions] = useState<Transcription[]>(() => {
    const saved = localStorage.getItem("transcribe_pro_sessions");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return INITIAL_TRANSCRIPTIONS;
  });

  const [currentTab, setCurrentTab] = useState<'dashboard' | 'library' | 'history'>("dashboard");
  const [selectedTranscriptionId, setSelectedTranscriptionId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<'All' | 'Favorites' | 'Recent' | 'Drafts'>("All");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Transcription process state (Screen 3)
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisUrl, setAnalysisUrl] = useState("");
  const [analysisProgress, setAnalysisProgress] = useState(65);
  const [analysisRemaining, setAnalysisRemaining] = useState(45);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Swipe animation helper (Library list matches Screen 2)
  const [swipedItemId, setSwipedItemId] = useState<string | null>(null);

  // Toast status messages
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Persist transcriptions
  useEffect(() => {
    localStorage.setItem("transcribe_pro_sessions", JSON.stringify(transcriptions));
  }, [transcriptions]);

  // Simulate progress when analyzing
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isAnalyzing && !analysisError) {
      interval = setInterval(() => {
        setAnalysisProgress((prev) => {
          if (prev >= 98) {
            return 98; // wait for full response
          }
          const increase = Math.random() * 4;
          return Math.min(98, Number((prev + increase).toFixed(1)));
        });
        setAnalysisRemaining((prev) => (prev > 1 ? prev - 1 : 1));
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing, analysisError]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleTranscribeSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!analysisUrl.trim()) return;

    // Validate a bit
    if (!analysisUrl.toLowerCase().includes("youtube.com") && !analysisUrl.toLowerCase().includes("youtu.be")) {
      showToast("Please enter a valid YouTube URL.");
      return;
    }

    // Begin progress screen (Screen 3)
    setIsAnalyzing(true);
    setAnalysisProgress(5);
    setAnalysisRemaining(40);
    setAnalysisError(null);

    // Initial jump to feel responsive
    setTimeout(() => setAnalysisProgress(35), 500);
    setTimeout(() => setAnalysisProgress(65), 1800);

    try {
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: analysisUrl })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to analyze video transcript.");
      }

      const newTranscription: Transcription = await response.json();

      // Update local storage/state
      setTranscriptions((prev) => [newTranscription, ...prev]);
      setIsAnalyzing(false);
      setAnalysisUrl("");

      // Highlight new compilation in summary view! (Screen 4)
      setSelectedTranscriptionId(newTranscription.id);
      showToast("Transcription Complete!");
    } catch (err: any) {
      console.error(err);
      setAnalysisError(err.message || "An unexpected error occurred.");
    }
  };

  const handleCancelTranscription = () => {
    setIsAnalyzing(false);
    setAnalysisUrl("");
    setAnalysisError(null);
  };

  const handleDeleteItem = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTranscriptions((prev) => prev.filter((item) => item.id !== id));
    setSwipedItemId(null);
    showToast("Transcription deleted.");
  };

  const handleToggleFavorite = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTranscriptions((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
      )
    );
  };



  const handleCopySummary = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast("Summary copied to clipboard!");
  };

  const handleDownloadPDF = (transcription: Transcription) => {
    try {
      const doc = new jsPDF();

      // Page setup & styling matches the classic Video Scribe design system
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(188, 1, 0); // Primary red accent #bc0100
      doc.text("TRANSCRIBE PRO - PREMIUM INTELLIGENCE REPORT", 14, 20);

      // Divider line
      doc.setDrawColor(188, 1, 0);
      doc.setLineWidth(0.8);
      doc.line(14, 25, 196, 25);

      // Document Title wrapping dynamically if long
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(26, 28, 28);

      const titleLines = doc.splitTextToSize(transcription.title, 182);
      let yPosition = 35;
      titleLines.forEach((line: string) => {
        doc.text(line, 14, yPosition);
        yPosition += 7;
      });

      // Metadata fields below title
      doc.setFont("Helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(120, 120, 120);
      doc.text(`Transcribed On: ${transcription.date}  |  Speaker: ${transcription.speaker}  |  Duration: ${transcription.duration}`, 14, yPosition);
      yPosition += 5;
      doc.text(`YouTube Reference: ${transcription.youtubeUrl}`, 14, yPosition);
      yPosition += 8;

      // Content spacer divider
      doc.setDrawColor(226, 226, 226);
      doc.line(14, yPosition, 196, yPosition);
      yPosition += 10;

      // section 1: Detailed Overview
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(26, 28, 28);
      doc.text("DETAILED OVERVIEW", 14, yPosition);
      yPosition += 7;

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);

      const paragraphs = transcription.summary.split("\n\n");
      paragraphs.forEach((pText) => {
        const splitP = doc.splitTextToSize(pText, 182);
        splitP.forEach((line: string) => {
          if (yPosition > 275) {
            doc.addPage();
            yPosition = 20;
          }
          doc.text(line, 14, yPosition);
          yPosition += 6;
        });
        yPosition += 4; // paragraph spacing
      });

      yPosition += 2;
      if (yPosition > 270) {
        doc.addPage();
        yPosition = 20;
      }
      doc.setDrawColor(226, 226, 226);
      doc.line(14, yPosition, 196, yPosition);
      yPosition += 8;

      // section 2: Key Takeaways
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(188, 1, 0); // red theme accent
      doc.text("KEY TAKEAWAYS", 14, yPosition);
      yPosition += 7;

      doc.setFont("Helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);

      transcription.takeaways.forEach((t) => {
        const wrapList = doc.splitTextToSize(`•  ${t}`, 180);
        wrapList.forEach((line: string) => {
          if (yPosition > 275) {
            doc.addPage();
            yPosition = 20;
          }
          doc.text(line, 14, yPosition);
          yPosition += 6;
        });
        yPosition += 2;
      });

      yPosition += 2;
      if (yPosition > 270) {
        doc.addPage();
        yPosition = 20;
      }
      doc.setDrawColor(226, 226, 226);
      doc.line(14, yPosition, 196, yPosition);
      yPosition += 8;



      // Report Footer branding
      if (yPosition > 265) {
        doc.addPage();
        yPosition = 20;
      }
      yPosition += 10;
      doc.setDrawColor(188, 1, 0);
      doc.line(14, yPosition, 196, yPosition);
      yPosition += 6;
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(188, 1, 0);
      doc.text("GENERATED VIA TRANSCRIBE PRO SCRIPT SYSTEM", 14, yPosition);

      // Trigger save file
      const safeTitle = transcription.title.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      doc.save(`${safeTitle}_intel_brief.pdf`);
      showToast("PDF report generated and downloaded!");
    } catch (e: any) {
      console.error("PDF compiling error: ", e);
      showToast("Failed to compile PDF. Please check your system layout.");
    }
  };

  // Filter & Search calculations
  const filteredTranscriptions = transcriptions.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.speaker.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    if (selectedFilter === "Favorites") return item.isFavorite;
    if (selectedFilter === "Recent") {
      // Return items added or transcribed is recent
      return item.status === "COMPLETED" || item.status === "ACTIVE";
    }
    if (selectedFilter === "Drafts") return item.status === "DRAFT";
    return true; // "All"
  });

  const selectedTranscription = transcriptions.find((item) => item.id === selectedTranscriptionId);

  return (
    <div className="relative min-h-screen bg-[#F9F9F9] text-[#1A1C1C] pb-24 font-sans selection:bg-red-200">

      {/* Toast Notice */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[100] bg-[#1a1c1c] text-[#F9F9F9] text-sm px-4 py-3 rounded-full flex items-center shadow-2xl gap-2 font-medium"
          >
            <Sparkles className="w-4 h-4 text-primary" />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header Controls */}
      {!isAnalyzing && !selectedTranscriptionId && (
        <header className="w-full sticky top-0 bg-[#F9F9F9]/95 backdrop-blur-md flex justify-between items-center px-4 py-3 z-40 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <img
              alt="User Profile"
              className="w-10 h-10 rounded-full border border-gray-100 object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDiqXg6qrXw4w89R0QRuWbDtlqjOuIBBZPxnOF2JtcXvlYyTAGT9iX_TzHM9cI2IZRCPmtw8SVLfpxi1eZpPr7twPls8RuJHvpgwYHY-Ud_6Az2swoRQHAaHnUjwUQwNNa40HraKcdP1pNdSDVqid7R7IKOysyFESUqealFdgJrWLez47vpTrYaiBDXGEUSChQvhW1auhTZtbNUdti9ydxOYy7Pi6p36Wc3JZ0gsOcYRjgiQDlPC9gYEhlArla2hljdNCjCoDrrvTo"
            />
            <h1 className="font-bold text-lg tracking-tight text-primary">Transcribe Pro</h1>
          </div>
          <button
            onClick={() => setIsSettingsOpen(true)}
            id="settings-trigger-btn"
            className="p-2 border border-gray-100 rounded-full hover:bg-gray-100 transition-colors text-gray-600"
          >
            <Settings className="w-5 h-5" />
          </button>
        </header>
      )}

      {/* Primary Container */}
      <main className="max-w-[720px] mx-auto px-4 mt-4">

        {/* ————— VIEW 1: PROGRESS COMPILING SCREEN (Screen 3) ————— */}
        {isAnalyzing && (
          <div className="flex flex-col min-h-[80vh] justify-center py-6">
            <header className="w-full flex justify-between items-center pb-6">
              <button
                onClick={handleCancelTranscription}
                className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 text-[#1a1c1c] transition-all"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-bold text-center text-primary">Transcribe Pro</h2>
              <div className="w-9" />
            </header>

            <div className="flex-1 flex flex-col items-center justify-center">
              {/* Large Video Thumbnail block */}
              <div className="w-full aspect-video rounded-xl overflow-hidden shadow-lg bg-gray-200 mb-6 relative">
                <img
                  alt="Analyzing Video Thumbnail"
                  className="w-full h-full object-cover grayscale-[30%] brightness-[80%]"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuDpUfmYNgxf7CDSmQE73FixnXsL5kP17U3MrqsHNHNLQ_AAgM0Rc93rgZ-dfcms1q4v-OoqfMnyT1_J6-k184kBrGsnheGZHrbLPUr0diKhGgZQ6UYb7Gu6cZIMqDVrrj7F1SyBWupXGtdQe6jb0x5Ot2xHCmFncZBn5y3PWOeUmrr8QziGP2l97eJktU87vlzvb-cLS4KCQNaYfrx7YmYkvh9m-0jkEkeB_G1nWkhuB-ucN5F-0XUDkveetnLIRy_Cl6ECYvTtbpM"
                />
                <div id="loader-bubble" className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <div className="bg-white/95 backdrop-blur-sm p-4 rounded-full shadow-2xl flex items-center justify-center">
                    <Hourglass className="w-8 h-8 text-primary animate-spin" />
                  </div>
                </div>
              </div>

              {/* Title representation */}
              <h2 className="font-bold text-xl text-center text-[#1A1C1C] mb-2 px-4 leading-snug">
                How to Build an AI App in 2024
              </h2>

              {/* Progress feedback */}
              <div className="w-full max-w-[480px] flex flex-col items-center mt-6">
                <p className="text-secondary text-sm text-center mb-4 animate-pulse">
                  {analysisError ? "Analyzing paused..." : "Analyzing audio and generating transcript..."}
                </p>

                {/* Progress bar container */}
                <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden mb-3">
                  <div
                    className="h-full bg-primary transition-all duration-1000 ease-out"
                    style={{ width: `${analysisProgress}%` }}
                  />
                </div>

                {/* Tracking stats */}
                <div className="w-full flex justify-between items-center px-1 text-xs font-semibold">
                  <span className="text-primary">{Math.floor(analysisProgress)}%</span>
                  <span className="text-secondary">
                    Estimate time remaining: {analysisError ? "paused" : `${analysisRemaining} seconds`}
                  </span>
                </div>

                {/* Backend Error notice */}
                {analysisError && (
                  <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-100 text-red-700 text-center text-sm w-full">
                    <p className="font-bold mb-1">We couldn&apos;t connect to Gemini</p>
                    <p className="text-xs">{analysisError}</p>
                    <p className="text-xs mt-2 underline">Check your internet connection or try again.</p>
                  </div>
                )}

                {/* Buttons controls */}
                <div className="flex gap-4 w-full justify-center mt-8">
                  <button
                    onClick={handleCancelTranscription}
                    className="px-8 py-3 rounded-full border border-gray-200 text-primary font-bold hover:bg-gray-100 transition-all text-sm shadow-sm"
                  >
                    Cancel
                  </button>
                  {analysisError && (
                    <button
                      onClick={() => handleTranscribeSubmit()}
                      className="px-8 py-3 rounded-full bg-primary text-white font-bold hover:opacity-90 transition-all text-xs shadow-md"
                    >
                      Retry Link
                    </button>
                  )}
                </div>
              </div>

              {/* Tips Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full mt-8 pt-6 border-t border-gray-100">
                <div className="p-4 rounded-xl bg-white border border-gray-100 flex gap-3 items-start">
                  <Sparkles className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#1A1C1C]">Precision Focus</h4>
                    <p className="text-xs text-secondary leading-relaxed mt-1">
                      Our Gemini models are optimized with special grounding for technical term accuracy and structured layout coding.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white border border-gray-100 flex gap-3 items-start">
                  <Shield className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-[#1A1C1C]">Secure Processing</h4>
                    <p className="text-xs text-secondary leading-relaxed mt-1">
                      Your transcription parameters and URLs are verified strictly on decoupled cloud environments using TLS configurations.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ————— VIEW 2: VIDEO SUMMARY RECAP DETAILS SCREEN (Screen 4) ————— */}
        {!isAnalyzing && selectedTranscription && (
          <div className="pb-12">

            {/* Nav top header */}
            <header className="w-full flex justify-between items-center py-4 border-b border-gray-100 mb-6 bg-[#F9F9F9] sticky top-0 z-30">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedTranscriptionId(null)}
                  className="p-2 rounded-full hover:bg-gray-100 text-gray-700 transition"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="font-bold text-lg text-primary">Video Summary</h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    handleToggleFavorite(selectedTranscription.id);
                    showToast(selectedTranscription.isFavorite ? "Removed from Favorites" : "Added to Favorites");
                  }}
                  className={`p-2 rounded-full border border-gray-100 transition-colors ${selectedTranscription.isFavorite ? "text-primary bg-red-50 border-red-100" : "text-gray-500 hover:bg-gray-100"
                    }`}
                >
                  <Star className="w-4 h-4 fill-current" />
                </button>
                <button
                  onClick={() => handleCopySummary(selectedTranscription.summary)}
                  className="p-2 border border-gray-100 rounded-full hover:bg-gray-100 text-gray-500 hover:text-primary transition-colors"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Video Hero Block */}
            <section className="mb-6 relative w-full aspect-video rounded-2xl overflow-hidden shadow-lg border border-gray-100">
              <img
                alt={selectedTranscription.title}
                className="w-full h-full object-cover"
                src={selectedTranscription.thumbnailUrl}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent flex flex-col justify-end p-6">
                <span className="bg-primary text-white text-[11px] font-bold px-2 py-0.5 rounded-sm w-fit mb-2 uppercase tracking-wide">
                  Video Recap
                </span>
                <h2 className="text-white font-bold text-xl md:text-2xl leading-snug tracking-tight">
                  {selectedTranscription.title}
                </h2>
                <p className="text-gray-300 text-xs mt-1 font-medium">
                  {selectedTranscription.date} • Speaker: {selectedTranscription.speaker}
                </p>
              </div>
            </section>

            {/* Detailed Overview Card */}
            <section className="bg-white rounded-2xl p-6 mb-6 shadow-sm border border-gray-100">
              <div className="flex items-center gap-2.5 mb-4">
                <FileText className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg text-[#1a1c1c]">Detailed Overview</h3>
              </div>
              <div className="text-secondary leading-relaxed text-[15px] space-y-4">
                {selectedTranscription.summary.split("\n\n").map((part, i) => (
                  <p key={i}>{part}</p>
                ))}
              </div>
            </section>

            {/* Bento Grid: Takeaways */}
            <div className="grid grid-cols-1 gap-6 mb-8">

              {/* Takeaways Card */}
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 relative overflow-hidden">
                {/* Visual indicator bar */}
                <div className="absolute top-0 bottom-0 left-0 w-1 bg-primary" />

                <div className="flex items-center gap-2 mb-4 pl-1">
                  <Sparkles className="w-5 h-5 text-primary" />
                  <h3 className="font-bold text-md text-[#1a1c1c]">Key Takeaways</h3>
                </div>

                <ul className="space-y-4 pl-1">
                  {selectedTranscription.takeaways.map((takeaway, idx) => (
                    <li key={idx} className="flex gap-3 items-start">
                      <CheckCircle className="w-4 h-4 text-primary flex-shrink-0 mt-1" />
                      <span className="text-sm text-secondary leading-relaxed">
                        {takeaway}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Sticky Actions bar */}
            <div className="flex gap-4 sticky bottom-4 z-40 bg-transparent">
              <button
                onClick={() => handleCopySummary(selectedTranscription.summary)}
                className="flex-1 bg-white hover:bg-gray-100 text-[#1a1c1c] border border-gray-200 font-bold py-4 px-6 rounded-full flex items-center justify-center gap-2 shadow-md hover:scale-[1.01] active:scale-[0.99] transition"
              >
                <Copy className="w-4 h-4 text-gray-500" />
                <span>Copy Summary</span>
              </button>

              <button
                onClick={() => handleDownloadPDF(selectedTranscription)}
                className="flex-1 bg-primary hover:bg-red-700 text-white font-bold py-4 px-6 rounded-full flex items-center justify-center gap-2 shadow-xl hover:scale-[1.01] active:scale-[0.99] transition bg-gradient-to-r from-red-600 to-red-700"
              >
                <Download className="w-4 h-4" />
                <span>Download PDF</span>
              </button>

              <button
                onClick={() => {
                  const itemsSummary = selectedTranscription.takeaways.map(t => `- ${t}`).join("\n");
                  handleCopySummary(`${selectedTranscription.title}\n\n${selectedTranscription.summary}\n\nTakeaways:\n${itemsSummary}`);
                }}
                className="bg-white p-4 text-secondary hover:text-[#1a1c1c] border border-gray-200 rounded-full flex items-center justify-center hover:bg-gray-100 active:scale-95 transition-all shadow-md flex-shrink-0"
                title="Share full report"
              >
                <Share2 className="w-4 h-4" />
              </button>
            </div>

          </div>
        )}

        {/* ————— VIEW 3: MAIN TABS CONTAINER ————— */}
        {!isAnalyzing && !selectedTranscriptionId && (
          <div>

            {/* Tab 1: Dashboard View */}
            {currentTab === "dashboard" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Hero Section Card matching Image 1 */}
                <section className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100">
                  <div className="space-y-4">
                    <h2 className="font-bold text-2xl md:text-3xl text-on-surface tracking-tight leading-none">
                      Start a New Transcription
                    </h2>
                    <p className="text-[#5F5E5E] text-[15px] leading-relaxed">
                      Paste any YouTube URL to generate a high-accuracy transcript & summary in seconds.
                    </p>

                    <form onSubmit={handleTranscribeSubmit} className="flex flex-col gap-4 pt-2">
                      <div className="relative flex items-center">
                        <LinkIcon className="absolute left-4 text-gray-400 w-5 h-5" />
                        <input
                          value={analysisUrl}
                          onChange={(e) => setAnalysisUrl(e.target.value)}
                          className="w-full pl-12 pr-4 py-4 bg-[#F9F9F9] border border-gray-100 rounded-xl focus:border-red-400 focus:bg-white text-sm outline-none transition-all placeholder:text-gray-400 placeholder:font-medium font-medium text-[#1A1C1C]"
                          placeholder="Paste YouTube link here..."
                          type="text"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full py-4 bg-primary text-white font-bold rounded-full shadow-lg hover:opacity-90 active:scale-[0.99] transition-all bg-gradient-to-r from-red-600 to-red-700 hover:shadow-xl text-[16px]"
                      >
                        Transcribe
                      </button>
                    </form>
                  </div>
                </section>

                {/* Popular sample suggestion bar */}
                <section className="flex flex-col gap-2">
                  <p className="text-xs font-bold text-gray-400 tracking-wider uppercase ml-1">Or test a quick sample link</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => {
                        setAnalysisUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
                        showToast("Link Auto-filled!");
                      }}
                      className="px-3.5 py-2 bg-white hover:bg-red-50 text-xs font-bold text-secondary hover:text-primary rounded-full transition-all border border-gray-100 flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Rick Astley - Never Gonna Give You Up</span>
                    </button>
                    <button
                      onClick={() => {
                        setAnalysisUrl("https://www.youtube.com/watch?v=Ke90Tje7VS0");
                        showToast("Link Auto-filled!");
                      }}
                      className="px-3.5 py-2 bg-white hover:bg-red-50 text-xs font-bold text-secondary hover:text-primary rounded-full transition-all border border-gray-100 flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>React Beginners Tutorial - Mosh</span>
                    </button>
                  </div>
                </section>

                {/* Recent Transcriptions header */}
                <section className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-lg text-[#1a1c1c]">Recent Transcriptions</h3>
                    <button
                      onClick={() => setCurrentTab("library")}
                      className="text-xs font-bold text-primary hover:underline transition-all"
                    >
                      View All
                    </button>
                  </div>

                  {/* Dynamic mapped cards from image 1 list */}
                  <div className="grid grid-cols-1 gap-4">
                    {transcriptions.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedTranscriptionId(item.id)}
                        className="bg-white rounded-2xl p-3 flex gap-4 shadow-sm border border-gray-100 active:scale-[0.99] hover:bg-gray-50/50 transition duration-200 cursor-pointer group"
                      >
                        {/* Video thumbnail with overlay */}
                        <div className="relative w-32 h-20 flex-shrink-0 bg-gray-100 rounded-lg overflow-hidden border border-gray-100/50">
                          <img alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition" src={item.thumbnailUrl} />
                          <div className="absolute bottom-1 right-1 bg-black/75 text-white text-[10px] font-bold px-1 rounded-sm">
                            {item.duration}
                          </div>
                        </div>

                        <div className="flex flex-col justify-center overflow-hidden flex-1">
                          <h4 className="font-bold text-sm text-on-surface truncate pr-2 group-hover:text-primary transition-colors">
                            {item.title}
                          </h4>
                          <p className="text-secondary text-xs mt-1">
                            Transcribed {item.date}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            )}

            {/* Tab 2: Library View */}
            {currentTab === "library" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                {/* Search transcripts */}
                <section>
                  <div className="relative flex items-center">
                    <Search className="absolute left-4 text-gray-400 w-5 h-5" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-white border border-gray-100 rounded-xl focus:border-red-400 focus:bg-white text-sm outline-none transition-all placeholder:text-gray-400 font-medium"
                      placeholder="Search transcripts..."
                      type="text"
                    />
                  </div>
                </section>

                {/* Filter Chips row with All / Favorites / Recent / Drafts */}
                <section className="flex gap-2 overflow-x-auto select-none no-scrollbar pb-1">
                  {(['All', 'Favorites', 'Recent', 'Drafts'] as const).map((filter) => {
                    const isActive = selectedFilter === filter;
                    return (
                      <button
                        key={filter}
                        onClick={() => setSelectedFilter(filter)}
                        className={`px-5 py-2 rounded-lg font-bold text-xs whitespace-nowrap active:scale-95 transition-all ${isActive
                          ? "bg-primary text-white shadow-sm"
                          : "bg-white text-[#1a1c1c] border border-gray-100 hover:bg-gray-50"
                          }`}
                      >
                        {filter}
                      </button>
                    );
                  })}
                </section>

                {/* Library Interactive Items list matching Swipe effect exactly as picture */}
                <section className="flex flex-col gap-4">
                  {filteredTranscriptions.length === 0 ? (
                    <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 shadow-sm">
                      <p className="text-gray-400 text-sm">No transcriptions matched your selection.</p>
                      <button
                        onClick={() => { setSelectedFilter("All"); setSearchQuery(""); }}
                        className="text-primary text-xs font-bold mt-2 underline"
                      >
                        Clear filters
                      </button>
                    </div>
                  ) : (
                    filteredTranscriptions.map((item) => {
                      const isSwiped = swipedItemId === item.id;

                      return (
                        <div
                          key={item.id}
                          className="relative overflow-hidden rounded-2xl bg-white shadow-sm border border-gray-100 group"
                        >
                          {/* Swipe-Action drawers (simulated in background) */}
                          <div className="absolute right-0 top-0 bottom-0 flex items-center pr-4 gap-3 bg-red-50 text-primary w-32 justify-end z-0">
                            <button
                              onClick={(e) => {
                                handleToggleFavorite(item.id, e);
                                setSwipedItemId(null);
                              }}
                              className="p-2 bg-white hover:bg-red-100 text-secondary hover:text-primary rounded-full transition shadow-sm"
                              title="Toggle Favorite"
                            >
                              <Star className={`w-4 h-4 ${item.isFavorite ? "fill-primary text-primary" : ""}`} />
                            </button>
                            <button
                              onClick={(e) => handleDeleteItem(item.id, e)}
                              className="p-2 bg-[#ba1a1a] hover:bg-red-700 text-white rounded-full transition shadow-sm"
                              title="Delete Session"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Interactive list item container */}
                          <div
                            onClick={() => {
                              if (isSwiped) {
                                setSwipedItemId(null);
                              } else {
                                setSelectedTranscriptionId(item.id);
                              }
                            }}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setSwipedItemId(isSwiped ? null : item.id);
                            }}
                            className={`relative flex p-4 bg-white gap-4 cursor-pointer border-l-4 transition-all z-10 select-none ${item.isFavorite ? "border-primary" : "border-transparent hover:border-red-300"
                              } ${isSwiped ? "-translate-x-28" : "translate-x-0"}`}
                            style={{ transition: "transform 0.3s cubic-bezier(0.2, 0, 0, 1)" }}
                          >

                            {/* Media thumbnail */}
                            <div className="relative flex-shrink-0 w-24 h-24 rounded-lg overflow-hidden bg-gray-100 border border-gray-100">
                              <img
                                alt={item.title}
                                className="w-full h-full object-cover"
                                src={item.thumbnailUrl}
                              />
                              <span className="absolute bottom-1 right-1 bg-black/75 text-white text-[10px] font-bold px-1 py-0.5 rounded-sm">
                                {item.duration}
                              </span>
                            </div>

                            {/* Details panel */}
                            <div className="flex flex-col justify-between py-0.5 flex-1 min-w-0">
                              <div>
                                <div className="flex justify-between items-start gap-2">
                                  <h3 className="font-bold text-sm text-[#1A1C1C] leading-snug line-clamp-2">
                                    {item.title}
                                  </h3>
                                  {item.isFavorite && (
                                    <Star className="w-4 h-4 text-primary fill-current flex-shrink-0 mt-0.5" />
                                  )}
                                </div>
                                <p className="text-secondary text-xs mt-1 truncate">
                                  {item.date} • Speaker: {item.speaker}
                                </p>
                              </div>

                              {/* Completed/Active Badges */}
                              <div className="flex items-center justify-between mt-2">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${item.status === 'COMPLETED' ? "bg-gray-100 text-[#5f5e5e]" :
                                  item.status === 'ACTIVE' ? "bg-red-50 text-primary" : "bg-gray-100 text-gray-400"
                                  }`}>
                                  {item.status.toLowerCase()}
                                </span>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSwipedItemId(isSwiped ? null : item.id);
                                  }}
                                  className="text-[11px] font-bold text-primary hover:bg-red-50 px-2 py-1 rounded transition md:opacity-0 group-hover:opacity-100"
                                >
                                  {isSwiped ? "Close" : "Swipe"}
                                </button>
                              </div>

                            </div>
                          </div>

                        </div>
                      );
                    })
                  )}
                </section>
              </motion.div>
            )}

            {/* Tab 3: History View */}
            {currentTab === "history" && (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col items-center justify-center text-center">
                  <div className="p-4 bg-red-50 rounded-full mb-4">
                    <HistoryIcon className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="font-bold text-lg text-on-surface">Compilation Log</h3>
                  <p className="text-secondary text-sm mt-2 max-w-sm">
                    Review and search history logs of previously initiated YouTube transcriber files.
                  </p>
                </div>

                <div className="space-y-4">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Previous Reports</h4>
                  <div className="grid grid-cols-1 gap-4">
                    {transcriptions.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedTranscriptionId(item.id)}
                        className="bg-white hover:bg-gray-50/50 p-4 rounded-xl shadow-xs border border-gray-100 flex items-center justify-between cursor-pointer transition group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-red-50 group-hover:text-primary transition flex-shrink-0 text-gray-500">
                            <Play className="w-4 h-4 fill-current" />
                          </div>
                          <div className="min-w-0 font-medium">
                            <p className="text-sm font-bold text-on-surface truncate pr-4">{item.title}</p>
                            <p className="text-xs text-secondary mt-0.5">{item.date} • {item.duration}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${item.status === 'COMPLETED' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'
                            }`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

          </div>
        )}

      </main>

      {/* Settings Panel Drawer / Modal component */}
      <AnimatePresence>
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">

            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-xs"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 overflow-hidden mx-4"
            >
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-bold text-lg text-primary">Settings & Info</h3>
                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="p-1 hover:bg-gray-100 rounded text-gray-500 font-bold"
                >
                  ✕
                </button>
              </div>

              {/* Developer credentials & profile */}
              <div className="space-y-4 text-sm mt-2">
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                  <img
                    alt="Authorized User"
                    className="w-12 h-12 rounded-full object-cover"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDiqXg6qrXw4w89R0QRuWbDtlqjOuIBBZPxnOF2JtcXvlYyTAGT9iX_TzHM9cI2IZRCPmtw8SVLfpxi1eZpPr7twPls8RuJHvpgwYHY-Ud_6Az2swoRQHAaHnUjwUQwNNa40HraKcdP1pNdSDVqid7R7IKOysyFESUqealFdgJrWLez47vpTrYaiBDXGEUSChQvhW1auhTZtbNUdti9ydxOYy7Pi6p36Wc3JZ0gsOcYRjgiQDlPC9gYEhlArla2hljdNCjCoDrrvTo"
                  />
                  <div>
                    <p className="font-bold text-[#1A1C1C]">Ayushi Shrivastav</p>
                    <p className="text-xs text-secondary">shrivastav.ayushi@gmail.com</p>
                  </div>
                </div>

                <div className="p-4 bg-red-50/50 border border-red-100 rounded-xl text-xs space-y-2 leading-relaxed">
                  <p className="font-bold text-primary">Gemini AI Integration Status:</p>
                  <p className="text-secondary font-medium">
                    This full-stack applet communicates with the server-side initialized <span className="font-semibold text-primary">gemini-3.5-flash</span> model.
                  </p>
                  <p className="text-secondary">
                    It crawls the entered YouTube link using Google Search grounding, preparing bespoke, pristine takeaways, recaps, and action items!
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="font-bold text-xs text-gray-400 tracking-wider uppercase">Application Metadata</p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-secondary">
                    <div className="p-2 bg-gray-50 rounded-lg">
                      <p className="text-gray-400 font-semibold mb-0.5">VERSION</p>
                      <p className="font-bold text-on-surface">v1.2.0 (Stable)</p>
                    </div>
                    <div className="p-2 bg-gray-50 rounded-lg">
                      <p className="text-gray-400 font-semibold mb-0.5">FRAMEWORK</p>
                      <p className="font-bold text-on-surface">React 19 & Tailwind v4</p>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-full mt-4 py-3 bg-primary text-white font-bold rounded-full text-center hover:opacity-90 active:scale-95 transition"
                >
                  Back to Dashboard
                </button>
              </div>
            </motion.div>

          </div>
        )}
      </AnimatePresence>

      {/* Sticky Bottom Tab Nav Bar (matches styling across Image 1 & Image 2) */}
      {!isAnalyzing && !selectedTranscriptionId && (
        <nav className="fixed bottom-0 w-full flex justify-around items-center px-4 pb-6 pt-2.5 bg-[#F9F9F9] border-t border-gray-100 shadow-2xl z-40 max-w-full">

          <button
            onClick={() => { setCurrentTab("dashboard"); setSelectedFilter("All"); }}
            className={`flex flex-col items-center justify-center p-1.5 px-4 rounded-full active:scale-90 transition-all ${currentTab === "dashboard"
              ? "bg-red-50 text-primary font-bold shadow-xs border border-red-100/50"
              : "text-secondary hover:text-[#1a1c1c]"
              }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">Dashboard</span>
          </button>

          <button
            onClick={() => { setCurrentTab("library"); setSelectedFilter("All"); }}
            className={`flex flex-col items-center justify-center p-1.5 px-4 rounded-full active:scale-90 transition-all ${currentTab === "library"
              ? "bg-red-50 text-primary font-bold shadow-xs border border-red-100/50"
              : "text-secondary hover:text-[#1a1c1c]"
              }`}
          >
            <Video className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">Library</span>
          </button>

          <button
            onClick={() => { setCurrentTab("history"); }}
            className={`flex flex-col items-center justify-center p-1.5 px-4 rounded-full active:scale-90 transition-all ${currentTab === "history"
              ? "bg-red-50 text-primary font-bold shadow-xs border border-red-100/50"
              : "text-secondary hover:text-[#1a1c1c]"
              }`}
          >
            <HistoryIcon className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">History</span>
          </button>

        </nav>
      )}

    </div>
  );
}
