import { Transcription } from "./types";

export const INITIAL_TRANSCRIPTIONS: Transcription[] = [
  {
    id: "item_1",
    title: "Advanced System Architecture for 2024",
    youtubeUrl: "https://www.youtube.com/watch?v=sys_arch_2024",
    duration: "12:45",
    date: "Oct 24, 2023",
    thumbnailUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuA1zCr1h_N3-yYWOBcdoyyUlAJ7WB-y8wkKXKBonaw3WpJFLQR_wpG2kV69ivm5yows8cuGerAG7uZQzwwqj6ug-3Xv96uI0medZabPXNhIGQQ85rj8hhZAOCJb32MCi4zKIdBuvTnmdmEQE5xI1ZXUboPAbSnFAhaNIFVyE-3wIp2IOWFcg4311sZtEaKYYmUM3NCAxQhVcaBrqS1l-eehi9i9ctCoSDsF8lWkcIfwmxo7vHFSSx9EyvbNR62PCuGejaMq5RCA5zA",
    status: "COMPLETED",
    speaker: "Sarah J.",
    isFavorite: false,
    summary: `This session provides a comprehensive review of advanced system architecture constraints in 2024, focusing on cloud native structures, caching, and low latency queuing mechanisms.

The presentation details modern practices to build edge-optimized backends that handle sudden high-bandwidth bursts gracefully. Attendees learn to structure resilient networks that separate analytical pipelines from low-latency transactional pipelines using reliable message busses and decoupled databases.`,
    takeaways: [
      "Decoupled asynchronous networks yield up to 40% reduction in average platform response latency.",
      "Edge caching and localized edge execution reduce server storage overhead significantly.",
      "Resilient system design requires separation of read and write pipelines with immediate backup consistency."
    ],
    actionItems: [
      { text: "Audit daily notification settings and network logs.", completed: false },
      { text: "Schedule two 90-minute design blocks for load balancing configs.", completed: false },
      { text: "Implement 'analog sundown' logging schemas.", completed: true }
    ]
  },
  {
    id: "item_2",
    title: "Product Strategy Meeting: Q4 Goals",
    youtubeUrl: "https://www.youtube.com/watch?v=prod_strat_q4",
    duration: "08:12",
    date: "Oct 22, 2023",
    thumbnailUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuAhnlQQ6lGUULmzyaNb4AEW_BiN6TKvV4WiIm2AJ1aDckSDrRERFIM9CJALXTByKluTDUQc5Q44xAInqDWtwosKdpLPW_jepiIRD0vcYKPEtqDWut0FpnWYuDTZaZ_B2p-CqYwiF2KOufS4lfE3vc19IN-MjmJtPloWO9DyrojT_KL0IKi2sD7uZ2dO7SIqnfWb2ljo1ofDUIqxjv2jx4xL9DRxAgNBD-o6-5xZ6epsgfQ_eICf6C9gIhe6di5hIWy0dJvNFShqvuw",
    status: "ACTIVE",
    speaker: "Multiple",
    isFavorite: true,
    summary: `A thorough summary of Q4 operational, engineering, and marketing strategy alignment. Product managers and engineers came together to outline primary launch scopes.

The stakeholders emphasize standard modern project design, focusing on delivering immediate user value rather than administrative overhead. Key milestones are detailed on key team charts, clarifying tasks and deadlines for all divisions.`,
    takeaways: [
      "Product metrics should prioritize daily active interactive engagements.",
      "Clear, bento-style design choices eliminate consumer decision paralysis.",
      "Team cross-functional boundaries must be minimized with direct integrations."
    ],
    actionItems: [
      { text: "Review active Q4 deliverables with engineering leads.", completed: false },
      { text: "Schedule alignment review meeting next Monday.", completed: false },
      { text: "Establish quantitative analytics tracking.", completed: false }
    ]
  },
  {
    id: "item_3",
    title: "The Future of AI Transcription Tech",
    youtubeUrl: "https://www.youtube.com/watch?v=future_ai_transcribe",
    duration: "24:30",
    date: "Oct 20, 2023",
    thumbnailUrl: "https://lh3.googleusercontent.com/aida-public/AB6AXuCGJ_Sjq0ozqkQsRR_4GRrZ-UDk7esSNVvvPEHvU7Hpgj69u94y9sXbKMB8vNiIl0iCY6N2oDphQ9eMIy_Ro0BEbGbTXgVCFJKY-KM6_Vz0YMtRZGVLK2cGAm4gSr3f1qz4f-_OTjvGDSkCmaR72rltCybw0tCSlM0R9DhVXRoYXR3hZ1Op8ii0wdXQX6gMBridNyvOM8XSipf19TvJTGJyMMGY6bAqpai5XQHmlBNDORbnT-H6mnzjXif6kBynoQq0_qc0bkSMLEc",
    status: "ARCHIVED",
    speaker: "David W.",
    isFavorite: false,
    summary: `This high-performance presentation discusses the next wave of AI processing, particularly on-device transcription models and live agent speech analysis.

The speaker details architectural adjustments that process raw speech streams with surgical accuracy, enabling live summarization of conversations without sending continuous metadata back to a remote cloud environment.`,
    takeaways: [
      "On-device neural engines are ready for near-instant offline translation workflows.",
      "Context-aware vocabulary maps drastically lower mechanical word error rates.",
      "Live streams should utilize direct PCM chunk formatting over standard video wrappers."
    ],
    actionItems: [
      { text: "Test on-device web assembly neural models.", completed: false },
      { text: "Compare word-error metrics across three language datasets.", completed: true }
    ]
  }
];
