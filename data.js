// =============================================================================
// IELTS Reading AI-Based Exam Portal — Starter Data & 50-MCQ Bank Generator
// =============================================================================

const STORAGE_KEYS = {
  LEARNER: "ielts_portal_learner_v1",
  PROGRESS: "ielts_portal_progress_v1",
  LOCKOUTS: "ielts_portal_lockouts_v1",
  LECTURES: "ielts_portal_lectures_v3",
  HISTORY: "ielts_portal_history_v1",
  GEMINI_KEY: "ielts_portal_gemini_key_v1",
  CERTIFICATES: "ielts_portal_certificates_v1",
  MEMBERSHIPS: "ielts_portal_memberships_v1",
};

// IELTS Band Score Estimator (0–9) from percentage
function estimateIeltsBand(percent) {
  const p = Number(percent || 0);
  if (p >= 95) return "9.0";
  if (p >= 88) return "8.5";
  if (p >= 80) return "7.5";
  if (p >= 70) return "6.5";
  if (p >= 60) return "6.0";
  if (p >= 50) return "5.5";
  if (p >= 40) return "5.0";
  if (p >= 20) return "4.0";
  return "3.0";
}

const EXAM_RULES = {
  examName: "IELTS READING",
  questionsPerAttempt: 5,
  marksPerQuestion: 1,
  totalMarks: 5,
  examTimeMinutes: 5, // 5 minutes for each 5-MCQ exam
  examTimeSeconds: 5 * 60,
  passPercentage: 80, // 4 out of 5 correct
  lockoutHours: 3,    // 3 hours block after a failure
  autoPassAfterConsecutiveFails: 5, // Auto-pass & report to Admin after 5 consecutive fails on an exam
  defaultValidityDays: 90, // 90 days learner usage validity
  targetBankSize: 50, // Generate 50 MCQs per lecture
  failMessage: "you have failed pls learn more and then sit for exam",
  lockoutMessage: "PLEASE READ AND COME AFTER 3 HOURS",
};

const EXAM_CATEGORIES = [
  {
    id: "practice",
    name: "Practice Exam",
    shortName: "Practice",
    description: "Core IELTS Reading video lectures with skimming, scanning, and MCQ drills. Pass each exam (80%+) to unlock the next lecture.",
    badge: "Step-by-Step Learning",
    icon: "book-open",
  },
  {
    id: "additional",
    name: "Additional Practice",
    shortName: "Additional",
    description: "Extra skill-building passages covering True/False/Not Given, vocabulary in context, inference, and matching headings.",
    badge: "Skill Reinforcement",
    icon: "layers",
  },
  {
    id: "model",
    name: "Model Test",
    shortName: "Model Test",
    description: "Full exam-style IELTS Reading simulations drawn randomly from 50-question pools under strict progression rules.",
    badge: "Exam Simulation",
    icon: "award",
  },
  {
    id: "writing",
    name: "Writing Module",
    shortName: "Writing",
    description: "Task 1 & Task 2 essay structure, coherence, grammar, and 50-MCQ drills.",
    badge: "Multi-Module",
    icon: "pen-tool",
  },
  {
    id: "speaking",
    name: "Speaking Module",
    shortName: "Speaking",
    description: "Fluency, Part 2 Cue Cards, Part 3 discussion skills, and 50-MCQ drills.",
    badge: "Multi-Module",
    icon: "mic",
  },
  {
    id: "listening",
    name: "Listening Module",
    shortName: "Listening",
    description: "Section signposting, distractor spotting, spelling checks, and 50-MCQ drills.",
    badge: "Multi-Module",
    icon: "headphones",
  },
  {
    id: "phonetics",
    name: "Phonetics Module",
    shortName: "Phonetics",
    description: "IPA sounds, word stress, connected speech, intonation, and 50-MCQ drills.",
    badge: "Multi-Module",
    icon: "volume-2",
  },
];

// Curated authentic IELTS Reading question templates per lecture theme
function buildFiftyMcqBank(seedItems, passageTitle, passageSummary) {
  const bank = seedItems.map((item, idx) => ({
    id: `${passageTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_q_${idx + 1}`,
    question: item.q,
    options: item.options,
    answer: item.answer,
    explanation: item.explanation || `Review the key idea from "${passageTitle}".`,
    skill: item.skill || "Reading Comprehension",
  }));

  // If the curated seed list already has 50, return it directly
  if (bank.length >= 50) return bank.slice(0, 50);

  // Additional authentic IELTS Reading comprehension / strategy MCQs tailored to the lecture topic
  const skillPool = [
    {
      q: `In "${passageTitle}", which reading strategy is most effective for locating a specific year or name?`,
      options: ["Scanning for keywords and capital letters", "Reading every word aloud slowly", "Memorizing the final paragraph first", "Ignoring paragraph headings"],
      answer: 0,
      skill: "Scanning",
    },
    {
      q: `What is the primary goal of skimming "${passageTitle}" before answering MCQs?`,
      options: ["To grasp the general structure and main idea", "To translate every unfamiliar word", "To guess all answers immediately", "To count the number of sentences"],
      answer: 0,
      skill: "Skimming",
    },
    {
      q: `When a statement in IELTS Reading contradicts the passage "${passageTitle}", the correct answer is:`,
      options: ["FALSE", "NOT GIVEN", "TRUE", "PARTIALLY TRUE"],
      answer: 0,
      skill: "T/F/NG",
    },
    {
      q: `When information about a claim is neither confirmed nor contradicted in "${passageTitle}", choose:`,
      options: ["NOT GIVEN", "FALSE", "TRUE", "IMPLIED"],
      answer: 0,
      skill: "T/F/NG",
    },
    {
      q: `In an IELTS Reading MCQ on "${passageTitle}", distractors are often created by:`,
      options: ["Using exact words from the text with an altered meaning", "Writing in a completely different language", "Leaving options blank", "Always making the longest option correct"],
      answer: 0,
      skill: "MCQ Strategy",
    },
    {
      q: `Which clue best helps you infer the meaning of an unknown word in "${passageTitle}"?`,
      options: ["Context clues in surrounding sentences", "The number of letters in the word", "Its alphabetical order", "The font size of the title"],
      answer: 0,
      skill: "Vocabulary in Context",
    },
    {
      q: `The topic sentence of a paragraph in "${passageTitle}" is most frequently placed:`,
      options: ["At or near the beginning of the paragraph", "Inside the page footer", "Only in the bibliography", "After the exam instructions"],
      answer: 0,
      skill: "Paragraph Structure",
    },
    {
      q: `Which transitional phrase signals a contrast in arguments within "${passageTitle}"?`,
      options: ["However / On the other hand", "Furthermore / In addition", "For example / Specifically", "Therefore / Consequently"],
      answer: 0,
      skill: "Cohesion",
    },
    {
      q: `Which linking word indicates a cause-and-effect relationship in "${passageTitle}"?`,
      options: ["Consequently", "Similarly", "Meanwhile", "Although"],
      answer: 0,
      skill: "Cohesion",
    },
    {
      q: `In "${passageTitle}", a paraphrase of "rapidly increased" would most likely be:`,
      options: ["Surged dramatically", "Declined steadily", "Remained constant", "Ended abruptly"],
      answer: 0,
      skill: "Paraphrasing",
    },
    {
      q: `If an option in "${passageTitle}" uses extreme words like "always" or "never", you should:`,
      options: ["Verify whether the passage makes an equally absolute claim", "Select it automatically", "Ignore the entire question", "Assume it is a typo"],
      answer: 0,
      skill: "Qualifier Analysis",
    },
    {
      q: `Which skill is tested when asked to choose the best title for a section of "${passageTitle}"?`,
      options: ["Matching Headings (Main Idea)", "Spelling accuracy", "Note dictation", "Handwriting speed"],
      answer: 0,
      skill: "Matching Headings",
    },
    {
      q: `When matching sentence endings for "${passageTitle}", the completed sentence must be:`,
      options: ["Both grammatically accurate and factually consistent with the text", "As short as possible", "Copied verbatim from the prompt", "Based solely on personal opinion"],
      answer: 0,
      skill: "Sentence Completion",
    },
    {
      q: `For summary completion tasks based on "${passageTitle}", what should you always check first?`,
      options: ["The maximum word limit instructed", "The color of the header", "The author's email address", "The total page count of the test"],
      answer: 0,
      skill: "Exam Instructions",
    },
    {
      q: `In "${passageTitle}", why do IELTS passages follow paraphrasing instead of exact keyword repetition?`,
      options: ["To test genuine comprehension rather than simple word matching", "To make the passage shorter", "To confuse dictionary apps", "Because synonyms are required by law"],
      answer: 0,
      skill: "Paraphrasing",
    },
    {
      q: `Which phrase best paraphrases "substantial evidence" in "${passageTitle}"?`,
      options: ["Considerable proof", "Minor rumor", "Temporary guess", "Unlikely exception"],
      answer: 0,
      skill: "Paraphrasing",
    },
    {
      q: `What does the word "mitigate" most closely mean when discussing solutions in "${passageTitle}"?`,
      options: ["Reduce the severity of", "Completely ignore", "Accelerate rapidly", "Measure numerically"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `If two paragraphs in "${passageTitle}" present opposing theories, the writer's attitude is best found by:`,
      options: ["Reading evaluative adverbs and concluding remarks carefully", "Counting proper nouns in each paragraph", "Checking only the first sentence of the passage", "Skipping to the next passage"],
      answer: 0,
      skill: "Author's Attitude",
    },
    {
      q: `Which time-management practice works best during an IELTS Reading exam like "${passageTitle}"?`,
      options: ["Allocating roughly 20 minutes per passage and moving on when stuck", "Spending 45 minutes on the first five questions", "Reading all three passages before looking at any question", "Answering questions strictly backwards"],
      answer: 0,
      skill: "Time Management",
    },
    {
      q: `When a passage like "${passageTitle}" contains technical terms, how should you handle them?`,
      options: ["Look for definitions or examples given right next to them in the text", "Stop the exam to memorize a glossary", "Assume they are distractors", "Replace them with random words"],
      answer: 0,
      skill: "Technical Reading",
    },
    {
      q: `Which word is closest in meaning to "crucial" in "${passageTitle}"?`,
      options: ["Essential", "Optional", "Accidental", "Irrelevant"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `What is the best synonym for "fluctuate" in academic IELTS Reading passages?`,
      options: ["Rise and fall irregularly", "Stay permanently flat", "Disappear completely", "Double every week"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `In "${passageTitle}", which phrase signals that the author is giving an illustration?`,
      options: ["For instance", "In contrast", "Despite this", "In conclusion"],
      answer: 0,
      skill: "Cohesion",
    },
    {
      q: `Which approach reduces careless errors in "${passageTitle}" MCQs?`,
      options: ["Eliminating clearly wrong options before choosing the best fit", "Changing every answer in the last 10 seconds", "Selecting the same letter for all five questions", "Avoiding re-reading the question stem"],
      answer: 0,
      skill: "MCQ Strategy",
    },
    {
      q: `In YES/NO/NOT GIVEN questions on "${passageTitle}", what is the main focus?`,
      options: ["The writer's views or claims", "Only historical dates", "The number of paragraphs", "Pronunciation rules"],
      answer: 0,
      skill: "Y/N/NG",
    },
    {
      q: `A "feasible" solution mentioned in "${passageTitle}" means a solution that is:`,
      options: ["Practical and achievable", "Impossible to test", "Overly expensive to imagine", "Strictly theoretical forever"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `What does "predominantly" mean in the context of "${passageTitle}"?`,
      options: ["Mainly or for the most part", "Rarely or almost never", "Secretly and quietly", "Temporarily"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `Which part of "${passageTitle}" usually summarizes the overall argument or implication?`,
      options: ["The concluding paragraph", "The exam cover page", "The candidate number box", "The margin notes"],
      answer: 0,
      skill: "Main Idea",
    },
    {
      q: `What is the purpose of referencing pronouns like "this trend" in "${passageTitle}"?`,
      options: ["To connect back to an idea explained in the previous sentence", "To introduce an unrelated topic", "To signal the end of the exam", "To repeat a citation number"],
      answer: 0,
      skill: "Reference Words",
    },
    {
      q: `When evaluating a quote from an expert in "${passageTitle}", what should you verify?`,
      options: ["Exactly what the expert supports or doubts according to the text", "The expert's middle name", "Whether the quote is on an even page", "How many commas appear inside the quotes"],
      answer: 0,
      skill: "Detail & Opinion",
    },
    {
      q: `The academic verb "corroborate" in IELTS Reading most nearly means:`,
      options: ["Confirm or support with evidence", "Challenge or disprove", "Delay indefinitely", "Simplify for beginners"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `The word "scarce" in "${passageTitle}" is opposite in meaning to:`,
      options: ["Abundant", "Limited", "Fragile", "Rare"],
      answer: 0,
      skill: "Antonyms",
    },
    {
      q: `In "${passageTitle}", "subsequently" refers to an event that happens:`,
      options: ["After another event", "Before everything else", "At the exact same second", "Never again"],
      answer: 0,
      skill: "Time Markers",
    },
    {
      q: `What does "comprehensive" mean when describing a study in "${passageTitle}"?`,
      options: ["Complete and including all relevant details", "Brief and incomplete", "Unverified and informal", "Outdated and inaccurate"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `Which option reflects a valid inference from "${passageTitle}"?`,
      options: ["A logical conclusion directly supported by clues in the passage", "A wild guess based on outside trivia", "A statement contradicting the data", "An opinion unrelated to the topic"],
      answer: 0,
      skill: "Inference",
    },
    {
      q: `The phrase "stem from" in "${passageTitle}" indicates:`,
      options: ["To originate or arise from a cause", "To disappear quickly", "To compare two opposites", "To predict the future"],
      answer: 0,
      skill: "Phrasal Verbs",
    },
    {
      q: `In IELTS Reading, "unprecedented" describes something that:`,
      options: ["Has never happened or been known before", "Happens every single day", "Was already forbidden", "Is easy to copy"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `What is the best meaning of "adverse" in phrases like "adverse effects"?`,
      options: ["Harmful or unfavorable", "Beneficial and lasting", "Invisible and harmless", "Predictable and positive"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `Why should you underline keywords in the question before reading "${passageTitle}"?`,
      options: ["To focus your scanning and spot paraphrases faster", "To decorate the question paper", "To check your pen ink", "To memorize the entire test"],
      answer: 0,
      skill: "Active Reading",
    },
    {
      q: `Which statement best summarizes the core reading rule for "${passageTitle}"?`,
      options: ["Base every answer strictly on evidence inside the passage", "Prioritize personal beliefs over the text", "Skip reading the passage completely", "Always choose Option C"],
      answer: 0,
      skill: "Core Rule",
    },
    {
      q: `In "${passageTitle}", what does the academic word "significant" most closely mean?`,
      options: ["Important or notable", "Trivial or minor", "Accidental or rare", "Temporary or hidden"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `Which approach is best when checking a numerical statistic in "${passageTitle}"?`,
      options: ["Verify both the exact figure and the unit or year attached to it", "Round the number randomly", "Ignore percentages", "Only look at the first digit"],
      answer: 0,
      skill: "Scanning",
    },
    {
      q: `What is the meaning of "controversial" when describing a proposal in "${passageTitle}"?`,
      options: ["Likely to provoke public disagreement or debate", "Universally accepted without question", "Illegal in every country", "Proven mathematically"],
      answer: 0,
      skill: "Academic Vocabulary",
    },
    {
      q: `In "${passageTitle}", which phrase signals a summary or conclusion?`,
      options: ["Overall / In essence", "For instance", "On the contrary", "Previously"],
      answer: 0,
      skill: "Cohesion",
    },
    {
      q: `Why should you re-read the final question option carefully in "${passageTitle}"?`,
      options: ["Distractors often differ by only a single qualifying word", "The final option is always correct", "Fonts change on the last option", "It carries double marks"],
      answer: 0,
      skill: "MCQ Strategy",
    },
  ];

  // Rotate options deterministically so correct answer isn't always index 0
  let i = 0;
  while (bank.length < 50 && i < skillPool.length) {
    const raw = skillPool[i];
    const shift = (i * 3 + bank.length) % 4;
    const rotated = raw.options.map((_, idx) => raw.options[(idx + 4 - shift) % 4]);
    const newAnswer = (raw.answer + shift) % 4;

    bank.push({
      id: `${passageTitle.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_gen_${bank.length + 1}`,
      question: raw.q,
      options: rotated,
      answer: newAnswer,
      explanation: `${passageSummary} (Skill focus: ${raw.skill}).`,
      skill: raw.skill,
    });
    i++;
  }

  return bank.slice(0, 50);
}

// =============================================================================
// Starter Seed MCQs for Each Video Lecture
// =============================================================================

const PRACTICE_L1_SEEDS = [
  // --- 5 Important Instructions (গুরুত্বপূর্ণ নির্দেশনাবলী) ---
  {
    q: "What is the total time limit for the IELTS Reading test?",
    options: ["45 minutes", "60 minutes", "75 minutes", "90 minutes"],
    answer: 1,
    skill: "Time Limit",
    explanation: "রিডিং টেস্টের জন্য মোট সময় ৬০ মিনিট।",
  },
  {
    q: "Unlike IELTS Listening, how much extra time is given to transfer Reading answers onto the answer sheet?",
    options: ["10 extra minutes", "5 extra minutes", "No extra time", "15 extra minutes"],
    answer: 2,
    skill: "Instructions",
    explanation: "লিসেনিং টেস্টের মতো এখানে উত্তরপত্রে উত্তর তোলার জন্য অতিরিক্ত কোনো সময় দেওয়া হয় না।",
  },
  {
    q: "If the instruction says 'NO MORE THAN TWO WORDS', what happens if you write three words?",
    options: ["You lose half a mark", "The answer is marked directly wrong / rejected", "Examiners pick the best two words", "Nothing happens"],
    answer: 1,
    skill: "Word Limit",
    explanation: "নির্দেশিত শব্দসীমার চেয়ে বেশি শব্দ লিখলে উত্তর সরাসরি বাতিল বলে গণ্য হবে।",
  },
  {
    q: "What does the instruction 'ONE WORD ONLY' strictly require?",
    options: ["One word or one short phrase", "Strictly a single word", "At least one sentence", "One word plus a number"],
    answer: 1,
    skill: "Word Limit",
    explanation: "'ONE WORD ONLY' নির্দেশনায় কেবল একটি শব্দই লিখতে হবে।",
  },
  {
    q: "Where should you write your answers while reading the IELTS passages?",
    options: ["On rough paper to copy later", "Directly on the main answer sheet as you read", "Only in your question booklet", "Wait until the final 2 minutes"],
    answer: 1,
    skill: "Answer Sheet",
    explanation: "পড়ার সাথে সাথেই মূল উত্তরপত্রে উত্তর লিখে ফেলুন।",
  },
  {
    q: "Is there any negative marking for wrong answers in the IELTS Reading test?",
    options: ["Yes, -0.25 per wrong answer", "Yes, -1 per wrong answer", "No, there is no negative marking", "Only for True/False questions"],
    answer: 2,
    skill: "Marking Rules",
    explanation: "আইইএলটিএস-এ ভুল উত্তরের জন্য কোনো নেগেটিভ মার্কিং নেই।",
  },
  {
    q: "What should you do if you do not know the answer to an IELTS Reading question?",
    options: ["Leave it blank", "Guess and write an answer rather than leaving it empty", "Skip the whole passage", "Write 'I don't know'"],
    answer: 1,
    skill: "Marking Rules",
    explanation: "কোনো উত্তর জানা না থাকলেও অনুমান করে উত্তর দিয়ে আসুন, কোনো প্রশ্ন ফাঁকা রাখবেন না।",
  },
  {
    q: "What happens if you make a spelling mistake on the IELTS Reading answer sheet?",
    options: ["It is always forgiven", "Marks will be deducted / marked incorrect", "Examiners auto-correct it", "Only proper nouns count"],
    answer: 1,
    skill: "Spelling & Grammar",
    explanation: "উত্তরপত্রে কোনো বানান ভুল বা ব্যাকরণগত ভুল হলে নম্বর কাটা যাবে।",
  },
  {
    q: "Which grammatical detail must you check carefully when writing completion answers?",
    options: ["Singular vs. Plural form", "Font size", "Handwriting slant", "Margin width"],
    answer: 0,
    skill: "Grammar",
    explanation: "একবচন-বহুবচন (Singular-Plural) লেখার ক্ষেত্রে সতর্ক থাকুন।",
  },
  {
    q: "Why is it risky to copy answers from the question paper to the answer sheet at the end?",
    options: ["Because there is no extra transfer time and you may run out of time", "Because pens stop working", "Because examiners forbid erasers", "Because answers disappear"],
    answer: 0,
    skill: "Time Management",
    explanation: "অতিরিক্ত সময় না থাকায় সাথে সাথেই মূল উত্তরপত্রে লিখতে হবে।",
  },
  // --- Tip 1: Skimming & Scanning ---
  {
    q: "What is the main purpose of 'Skimming' (স্কিমিং)?",
    options: ["Reading every single word carefully", "Quickly glancing over the passage to understand the main idea or theme", "Memorizing every number in the text", "Counting paragraph lengths"],
    answer: 1,
    skill: "Tip 1: Skimming",
    explanation: "দ্রুত চোখ বুলিয়ে মূল বিষয়বস্তু বা প্যারাগ্রাফের থিম বোঝার কৌশলকে স্কিমিং বলে।",
  },
  {
    q: "What is 'Scanning' (স্ক্যানিং) best used for in IELTS Reading?",
    options: ["Finding specific names, years, dates, or exact facts quickly", "Guessing the author's childhood", "Understanding poetry rhythm", "Rewriting the title"],
    answer: 0,
    skill: "Tip 1: Scanning",
    explanation: "নির্দিষ্ট নাম, সাল বা তথ্য দ্রুত খুঁজে বের করার জন্য স্ক্যানিং ব্যবহার করা হয়।",
  },
  {
    q: "Which reading technique should you use to find the year '1995' inside a long passage?",
    options: ["Scanning", "Translating", "Dictating", "Proofreading"],
    answer: 0,
    skill: "Tip 1: Scanning",
    explanation: "সাল বা সংখ্যা খুঁজতে স্ক্যানিং সবচেয়ে কার্যকর।",
  },
  {
    q: "Should you read every single line in detail before knowing what the passage is about?",
    options: ["Yes, read slowly 3 times", "No, skim quickly first to grasp the overall theme", "Yes, start from the last paragraph", "Read only footnotes"],
    answer: 1,
    skill: "Tip 1: Skimming",
    explanation: "পুরো প্যাসেজের প্রতিটি লাইন খুঁটিয়ে না পড়ে দ্রুত স্কিমিং করে থিম বোঝা উচিত।",
  },
  {
    q: "Combining Skimming and Scanning primarily helps you:",
    options: ["Save time and locate answers faster", "Make the passage longer", "Avoid reading the questions", "Skip spelling checks"],
    answer: 0,
    skill: "Tip 1: Skimming & Scanning",
    explanation: "স্কিমিং ও স্ক্যানিং আয়ত্ত করলে কম সময়ে সঠিক উত্তর পাওয়া যায়।",
  },
  // --- Tip 2: Guessing Meaning from Context ---
  {
    q: "What should you do when you encounter an unknown or difficult word in the passage?",
    options: ["Panic and stop reading", "Guess its meaning from the context (sentences before and after)", "Leave the question blank immediately", "Read the dictionary rule"],
    answer: 1,
    skill: "Tip 2: Context Clues",
    explanation: "বাক্যের আগের ও পরের অংশ পড়ে প্রেক্ষাপট থেকে শব্দের অর্থ অনুমান (Guessing meaning from context) করুন।",
  },
  {
    q: "Is it normal to find unfamiliar words in an IELTS Reading passage?",
    options: ["No, every word is Grade 1 level", "Yes, it is completely normal", "Only in the instructions", "Never in Academic Reading"],
    answer: 1,
    skill: "Tip 2: Context Clues",
    explanation: "প্যাসেজে অনেক অজানা এবং কঠিন শব্দ থাকাটা স্বাভাবিক।",
  },
  {
    q: "What does 'Guessing meaning from context' rely on?",
    options: ["Reading the sentences before and after the unknown word", "Counting vowels in the word", "Checking alphabetical order", "Skipping the whole paragraph"],
    answer: 0,
    skill: "Tip 2: Context Clues",
    explanation: "বাক্যের আগের ও পরের অংশ পড়ে প্রেক্ষাপট থেকে অর্থ অনুমান করতে হয়।",
  },
  {
    q: "Trying to know the exact meaning of every single word in the passage will mostly cause you to:",
    options: ["Finish 30 minutes early", "Waste valuable time during the 60-minute test", "Get automatic bonus marks", "Skip the answer sheet"],
    answer: 1,
    skill: "Tip 2: Context Clues",
    explanation: "প্রতিটি শব্দের অর্থ খুঁজতে গেলে সময় নষ্ট হয়।",
  },
  // --- Tip 3: Keywords ---
  {
    q: "What should you underline first when reading an IELTS Reading question?",
    options: ["The most important words (Keywords)", "Every 'the' and 'a'", "The page number", "Your signature"],
    answer: 0,
    skill: "Tip 3: Keywords",
    explanation: "প্রথমে প্রশ্ন পড়ে এর সবচেয়ে গুরুত্বপূর্ণ শব্দগুলো (কীওয়ার্ড) আন্ডারলাইন করুন।",
  },
  {
    q: "How do underlined keywords help you during the exam?",
    options: ["They guide you quickly to the relevant part of the passage", "They give extra marks", "They replace spelling rules", "They reduce the number of passages"],
    answer: 0,
    skill: "Tip 3: Keywords",
    explanation: "কীওয়ার্ড প্যাসেজে আপনাকে দ্রুত উত্তরের কাছে নিয়ে যায়।",
  },
  {
    q: "Which of the following is the BEST example of a strong keyword for scanning?",
    options: ["'the'", "'and'", "'Australia, 2018'", "'very'"],
    answer: 2,
    skill: "Tip 3: Keywords",
    explanation: "নাম, স্থান ও সাল দ্রুত স্ক্যান করে খুঁজে পাওয়া যায়।",
  },
  {
    q: "After underlining keywords in the question, what is your next step?",
    options: ["Look for those keywords (or their synonyms) in the passage", "Close the booklet", "Count total words", "Copy the question onto the answer sheet"],
    answer: 0,
    skill: "Tip 3: Keywords",
    explanation: "এরপর প্যাসেজে গিয়ে সেই শব্দগুলো বা সমার্থক শব্দ খুঁজুন।",
  },
  // --- Tip 4: Synonyms & Paraphrasing ---
  {
    q: "Do IELTS Reading questions usually repeat the exact same words from the passage?",
    options: ["Yes, always word-for-word", "Rarely — they mostly use synonyms and paraphrasing", "Never uses English words", "Only in the conclusion"],
    answer: 1,
    skill: "Tip 4: Paraphrasing",
    explanation: "প্রশ্নে ব্যবহৃত শব্দগুলো হুবহু প্যাসেজে খুব কমই থাকে; সমার্থক শব্দ ও প্যারাফ্রেজিং ব্যবহৃত হয়।",
  },
  {
    q: "What is 'Paraphrasing' (প্যারাফ্রেজিং)?",
    options: ["Writing the same meaning using different words or sentence structure", "Deleting a paragraph", "Misspelling keywords", "Repeating the title twice"],
    answer: 0,
    skill: "Tip 4: Paraphrasing",
    explanation: "একই অর্থ ভিন্ন শব্দ বা বাক্য ঘুরিয়ে লেখাকে প্যারাফ্রেজিং বলে।",
  },
  {
    q: "According to the lecture notes, what is the 'main key' (মূল চাবিকাঠি) to scoring well in IELTS Reading?",
    options: ["Learning lots of synonyms and paraphrasing", "Writing in red ink", "Memorizing old answer keys", "Skipping passage 2"],
    answer: 0,
    skill: "Tip 4: Synonyms",
    explanation: "প্রচুর সমার্থক শব্দ শেখা রিডিংয়ে ভালো করার মূল চাবিকাঠি।",
  },
  {
    q: "Which word is the closest synonym for 'rapidly' in a reading passage?",
    options: ["Slowly", "Quickly", "Rarely", "Carefully"],
    answer: 1,
    skill: "Tip 4: Synonyms",
    explanation: "'Rapidly' শব্দের সমার্থক শব্দ হলো 'Quickly'।",
  },
  {
    q: "Which phrase paraphrases 'difficult to solve'?",
    options: ["Easy to ignore", "Challenging to resolve", "Simple to copy", "Quick to forget"],
    answer: 1,
    skill: "Tip 4: Paraphrasing",
    explanation: "'Challenging to resolve' হলো 'difficult to solve'-এর সঠিক প্যারাফ্রেজ।",
  },
  // --- Tip 5: Time Management ---
  {
    q: "How many passages are in the IELTS Reading test?",
    options: ["2 passages", "3 passages", "4 passages", "5 passages"],
    answer: 1,
    skill: "Tip 5: Time Management",
    explanation: "রিডিং টেস্টে মোট ৩টি প্যাসেজ থাকে।",
  },
  {
    q: "What is the recommended maximum time to spend on each IELTS Reading passage?",
    options: ["10 minutes", "15 minutes", "20 minutes", "30 minutes"],
    answer: 2,
    skill: "Tip 5: Time Management",
    explanation: "নিয়ম করে প্রতি প্যাসেজের জন্য সর্বোচ্চ ২০ মিনিট সময় বরাদ্দ করুন।",
  },
  {
    q: "What should you do if you get stuck on a difficult question?",
    options: ["Spend 15 minutes staring at it", "Move on to the next question so you don't waste time", "Cancel the exam", "Rewrite the paragraph"],
    answer: 1,
    skill: "Tip 5: Time Management",
    explanation: "কোনো একটি কঠিন প্রশ্নে আটকে গেলে সময় নষ্ট না করে পরের প্রশ্নে চলে যান।",
  },
  {
    q: "3 passages × 20 minutes per passage equals:",
    options: ["40 minutes", "50 minutes", "60 minutes", "80 minutes"],
    answer: 2,
    skill: "Tip 5: Time Management",
    explanation: "৩টি প্যাসেজের জন্য মোট সময় ৬০ মিনিট।",
  },
  // --- Tip 6: T/F/NG vs Y/N/NG ---
  {
    q: "What happens if a question asks for 'True/False/Not Given' and you write 'Yes' instead of 'True'?",
    options: ["It is accepted as correct", "It is marked WRONG", "You get half a mark", "Examiners change it to True"],
    answer: 1,
    skill: "Tip 6: Instructions",
    explanation: "যেখানে True লেখার কথা সেখানে Yes লিখলে উত্তর ভুল বলে গণ্য হবে।",
  },
  {
    q: "Which pair of question types must you NEVER mix up in your answers?",
    options: ["True/False/Not Given vs. Yes/No/Not Given", "Skimming vs. Reading", "Pen vs. Pencil", "Title vs. Subtitle"],
    answer: 0,
    skill: "Tip 6: Instructions",
    explanation: "'True/False/Not Given' নাকি 'Yes/No/Not Given' চাওয়া হয়েছে, তা ভালোভাবে খেয়াল করুন।",
  },
  {
    q: "If the instruction specifies 'YES / NO / NOT GIVEN', which answer format is valid?",
    options: ["TRUE", "FALSE", "YES", "RIGHT"],
    answer: 2,
    skill: "Tip 6: Instructions",
    explanation: "YES/NO/NOT GIVEN প্রশ্নে শুধুমাত্র YES, NO, অথবা NOT GIVEN লিখতে হবে।",
  },
  // --- Tip 7: Read Questions Before Passage ---
  {
    q: "According to Tip 7, what should you read FIRST before starting to read the passage?",
    options: ["Quickly read the questions first", "Read the back cover", "Read the passage backwards", "Read only the last line"],
    answer: 0,
    skill: "Tip 7: Reading Order",
    explanation: "প্যাসেজ পড়া শুরু করার আগে প্রশ্নগুলো একবার দ্রুত পড়ে নিন।",
  },
  {
    q: "Why does reading questions before the passage help your brain?",
    options: ["Your brain automatically knows what kind of information to search for", "It makes the font bigger", "It reduces total questions", "It eliminates spelling rules"],
    answer: 0,
    skill: "Tip 7: Reading Order",
    explanation: "এতে প্যাসেজ পড়ার সময় আপনার মস্তিষ্ক স্বয়ংক্রিয়ভাবেই জানবে যে তাকে কী ধরনের তথ্য খুঁজতে হবে।",
  },
  {
    q: "Should your first read of the questions before the passage be slow or quick?",
    options: ["A quick scan to know what to look for", "A 15-minute deep memorization", "Copy them all out first", "Skip them entirely"],
    answer: 0,
    skill: "Tip 7: Reading Order",
    explanation: "প্রশ্নগুলো একবার দ্রুত পড়ে নেওয়া উচিত।",
  },
  // --- Tip 8: Read Variety of Texts ---
  {
    q: "Which newspapers are recommended in the notes to improve IELTS Reading habits?",
    options: ["Only comic books", "The Guardian and BBC News", "Social media memes only", "Cooking recipes only"],
    answer: 1,
    skill: "Tip 8: Diverse Reading",
    explanation: "নিয়মিত ইংরেজি পত্রিকা (যেমন- The Guardian, BBC News) পড়ার অভ্যাস করুন।",
  },
  {
    q: "Besides newspapers, what other reading materials are suggested for daily practice?",
    options: ["Science articles, journals, and magazines", "Only grocery lists", "Only text messages", "Only road signs"],
    answer: 0,
    skill: "Tip 8: Diverse Reading",
    explanation: "বিজ্ঞান বিষয়ক আর্টিকেল, জার্নাল এবং ম্যাগাজিন পড়ার অভ্যাস করুন।",
  },
  {
    q: "Why should you NOT limit your reading practice strictly to IELTS books?",
    options: ["Reading diverse real-world texts builds broader vocabulary and speed", "IELTS books have no words", "Newspapers give you exam answers", "Journals replace the test"],
    answer: 0,
    skill: "Tip 8: Diverse Reading",
    explanation: "শুধু আইইএলটিএস বইয়ের মধ্যে সীমাবদ্ধ না থেকে বিভিন্ন ধরণের টেক্সট পড়লে দক্ষতা দ্রুত বাড়ে।",
  },
  // --- Tip 9: First & Last Sentence / Matching Headings ---
  {
    q: "Where is the 'Main Idea' of a paragraph usually hidden?",
    options: ["Inside the first or last sentence of the paragraph", "Only in the middle word", "Always in the page footer", "Only inside brackets"],
    answer: 0,
    skill: "Tip 9: Main Idea",
    explanation: "সাধারণত কোনো একটি প্যারাগ্রাফের মূল বক্তব্য সেই প্যারাগ্রাফের প্রথম অথবা শেষ বাক্যের ভেতরেই লুকিয়ে থাকে।",
  },
  {
    q: "For which IELTS Reading question type does reading the first and last sentences work BEST?",
    options: ["Matching Headings", "Counting syllables", "Typing speed", "Audio dictation"],
    answer: 0,
    skill: "Tip 9: Matching Headings",
    explanation: "'Matching Headings' প্রশ্নের ক্ষেত্রে এই কৌশলটি দারুণ কাজ করে।",
  },
  {
    q: "When solving 'Matching Headings', which parts of each paragraph deserve extra attention?",
    options: ["First and last sentences", "Only punctuation marks", "Random dates only", "Word count"],
    answer: 0,
    skill: "Tip 9: Matching Headings",
    explanation: "প্যারাগ্রাফের প্রথম ও শেষ বাক্য মন দিয়ে পড়লে মূল ভাব ধরা সহজ হয়।",
  },
  // --- Tip 10: Timed Mock Tests ---
  {
    q: "What is described as the most important part of final IELTS Reading preparation?",
    options: ["Taking regular timed 60-minute mock tests", "Only watching movies", "Studying without a clock", "Skipping practice entirely"],
    answer: 0,
    skill: "Tip 10: Mock Tests",
    explanation: "প্রস্তুতির সবচেয়ে গুরুত্বপূর্ণ অংশ হলো নিয়মিত ঘড়ি ধরে ৬০ মিনিটের পূর্ণাঙ্গ রিডিং মক টেস্ট দেওয়া।",
  },
  {
    q: "After finishing a timed 60-minute mock test, what should you do next?",
    options: ["Analyze your mistakes and correct them", "Throw the test away immediately", "Never check the answers", "Stop preparing"],
    answer: 0,
    skill: "Tip 10: Error Analysis",
    explanation: "নিজের ভুলগুলো বিশ্লেষণ করে শুধরে নিন।",
  },
  {
    q: "How often should you take a full 60-minute timed Reading mock test in the weeks right before the exam?",
    options: ["Every day (daily)", "Once a year", "Never", "Once every two months"],
    answer: 0,
    skill: "Tip 10: Mock Tests",
    explanation: "পরীক্ষার ঠিক আগের সপ্তাহগুলোতে প্রতিদিন ঘড়ি ধরে ৬০ মিনিটের পূর্ণাঙ্গ রিডিং টেস্ট দিন।",
  },
  // --- Portal / Video Lecture Integration Checks ---
  {
    q: "Which video lecture link is assigned for IELTS Reading Lecture 01?",
    options: ["https://youtu.be/ie10xdIMJes", "https://example.com/demo1", "https://example.org/demo2", "https://example.net/demo3"],
    answer: 0,
    skill: "Lecture Source",
    explanation: "Video Lecture 01 URL: https://youtu.be/ie10xdIMJes",
  },
  {
    q: "Which Google Sites study resource link accompanies IELTS Reading Lecture 01?",
    options: ["https://sites.google.com/view/ieltserading-/home", "https://example.com/notes", "https://example.org/old", "https://example.net/test"],
    answer: 0,
    skill: "Lecture Source",
    explanation: "Source URL: https://sites.google.com/view/ieltserading-/home",
  },
  {
    q: "How many random MCQs are shown one by one in each attempt of this exam portal from the 50-MCQ bank?",
    options: ["5 random MCQs", "10 MCQs all at once", "25 MCQs", "All 50 MCQs"],
    answer: 0,
    skill: "Portal Exam Rule",
    explanation: "প্রতিবার ৫০টি MCQ ব্যাংক থেকে র‍্যান্ডমভাবে ৫টি MCQ একটি একটি করে আসবে (পাস মার্ক ৮০% / ৫-এর মধ্যে ৪)।",
  },
];

const PRACTICE_L2_SEEDS = [
  {
    q: "In a True/False/Not Given task, what distinguishes 'FALSE' from 'NOT GIVEN'?",
    options: ["FALSE contradicts the text; NOT GIVEN is not addressed enough to judge", "They are completely interchangeable", "FALSE is for opinions; NOT GIVEN is for dates", "NOT GIVEN means the passage is missing a page"],
    answer: 0,
    skill: "T/F/NG",
    explanation: "Only choose FALSE when the passage clearly states the opposite. Otherwise choose NOT GIVEN.",
  },
  {
    q: "Passage says: 'The museum opens daily except Mondays.' Statement: 'The museum is open every day of the week.'",
    options: ["TRUE", "FALSE", "NOT GIVEN", "UNKNOWN"],
    answer: 1,
    skill: "T/F/NG",
    explanation: "Closing on Mondays directly contradicts being open every day of the week.",
  },
  {
    q: "Passage says: 'The expedition reached the summit in 1998.' Statement: 'The expedition was funded by a university.'",
    options: ["TRUE", "FALSE", "NOT GIVEN", "IMPLIED"],
    answer: 2,
    skill: "T/F/NG",
    explanation: "Funding is never mentioned, so the statement is NOT GIVEN.",
  },
  {
    q: "Which modal verb in a passage indicates strong certainty?",
    options: ["Might", "Could", "Must", "Possibly"],
    answer: 2,
    skill: "Modality",
    explanation: "'Must' expresses high certainty compared to tentative modals like 'might' or 'could'.",
  },
  {
    q: "Why should you pay close attention to words like 'only', 'mainly', and 'rarely'?",
    options: ["They often flip a TRUE statement into FALSE or vice versa", "They are always ignored by examiners", "They indicate spelling errors", "They appear only in the title"],
    answer: 0,
    skill: "Qualifier Analysis",
    explanation: "Small qualifiers narrow or broaden claims and frequently determine the exact answer.",
  },
  {
    q: "What is the best meaning of 'ameliorate' in academic texts?",
    options: ["Make something bad better", "Make a situation worse", "Record data in a chart", "Split into two parts"],
    answer: 0,
    skill: "Academic Vocabulary",
    explanation: "'Ameliorate' means to improve or relieve an unsatisfactory condition.",
  },
  {
    q: "In Matching Headings, how many headings are typically provided compared to paragraphs?",
    options: ["Usually more headings than paragraphs", "Always fewer headings than paragraphs", "Exactly one heading total", "Only two headings for all passages"],
    answer: 0,
    skill: "Matching Headings",
    explanation: "Extra distractor headings are included so you must match the true main idea of each paragraph.",
  },
  {
    q: "A paragraph describing causes followed by a proposed remedy would best suit which heading?",
    options: ["Origins of the Issue and a Possible Solution", "A Brief History of Ancient Rome", "Financial Losses in 1850", "Unrelated Travel Advice"],
    answer: 0,
    skill: "Matching Headings",
    explanation: "Headings must cover the full scope of the paragraph, not just one minor example.",
  },
  {
    q: "Which phrase is a paraphrase of 'despite the challenges'?",
    options: ["In spite of the obstacles", "Because of the rewards", "Prior to the meeting", "According to the survey"],
    answer: 0,
    skill: "Paraphrasing",
    explanation: "'In spite of the obstacles' preserves the exact concessive meaning.",
  },
  {
    q: "What should you do if a passage quotes two opposing scientists?",
    options: ["Track which specific claim belongs to which scientist", "Combine their views into one sentence", "Ignore both names completely", "Assume the first scientist is always wrong"],
    answer: 0,
    skill: "Matching Features",
    explanation: "Matching features questions test careful attribution of claims to the right person.",
  },
];

const ADDITIONAL_L1_SEEDS = [
  {
    q: "Which reading skill is most useful when the question asks 'What is the writer's main purpose?'",
    options: ["Evaluating the tone and overarching argument across the passage", "Counting the number of commas", "Reading only the longest word in paragraph 2", "Looking only at numbers"],
    answer: 0,
    skill: "Global Understanding",
    explanation: "Purpose questions require stepping back to understand why the entire text was written.",
  },
  {
    q: "What does the academic word 'inevitable' mean?",
    options: ["Certain to happen and unavoidable", "Easily prevented", "Doubtful and rare", "Completely accidental"],
    answer: 0,
    skill: "Vocabulary",
    explanation: "Something 'inevitable' cannot be avoided.",
  },
  {
    q: "When a passage says 'sales plummeted in Q3', which trend occurred?",
    options: ["A sharp drop", "A gradual climb", "No change", "A brief plateau"],
    answer: 0,
    skill: "Trend Vocabulary",
    explanation: "'Plummeted' denotes a sudden, steep fall.",
  },
  {
    q: "Which sentence demonstrates a neutral, objective tone?",
    options: ["The survey recorded a 12% increase in bicycle commuting.", "It is shockingly foolish not to ride a bike everywhere!", "Everyone obviously hates driving cars.", "Bicycles are the single greatest invention of all time."],
    answer: 0,
    skill: "Tone",
    explanation: "Academic writing reports measured facts without emotional exaggeration.",
  },
  {
    q: "What is the best meaning of 'resilient'?",
    options: ["Able to recover quickly from difficulties", "Easily broken", "Slow to adapt", "Permanently damaged"],
    answer: 0,
    skill: "Vocabulary",
    explanation: "'Resilient' describes strength and flexibility in overcoming setbacks.",
  },
];

const MODEL_L1_SEEDS = [
  {
    q: "In a full IELTS Reading Model Test, how many questions are there in total across all three passages?",
    options: ["20", "30", "40", "50"],
    answer: 2,
    skill: "Exam Format",
    explanation: "The standard IELTS Reading test contains 40 questions worth 1 mark each.",
  },
  {
    q: "Which band score strategy ensures the highest overall Reading score?",
    options: ["Completing easier questions first and double-checking word limits", "Leaving blank spaces for tough questions", "Ignoring spelling in completion answers", "Spending 40 minutes on Passage 1"],
    answer: 0,
    skill: "Test Strategy",
    explanation: "Accuracy on word limits and steady pacing across all 3 passages maximize your score.",
  },
  {
    q: "In Sentence Completion, if the instruction says 'NO MORE THAN TWO WORDS', which answer is INVALID?",
    options: ["Solar power", "Renewable clean energy", "Clean energy", "Electricity"],
    answer: 1,
    skill: "Instructions",
    explanation: "'Renewable clean energy' contains three words, violating the two-word limit.",
  },
  {
    q: "What does the phrase 'a growing body of evidence' mean?",
    options: ["An increasing amount of research proof", "A single unverified rumor", "A physical museum exhibit", "A declining number of surveys"],
    answer: 0,
    skill: "Collocations",
    explanation: "In academic prose, a 'body of evidence' refers to accumulated supporting research.",
  },
  {
    q: "If a passage states 'The policy was initially rejected but later adopted in modified form,' what happened?",
    options: ["A revised version was eventually accepted", "The policy was permanently banned", "It was accepted immediately without edits", "It was never discussed"],
    answer: 0,
    skill: "Detail & Sequence",
    explanation: "Notice the timeline shift from 'initially rejected' to 'later adopted in modified form'.",
  },
];

const DEFAULT_LECTURES = [
  // PRACTICE EXAM
  {
    id: "practice_01",
    category: "practice",
    number: 1,
    title: "Video Lecture 01: IELTS Reading নির্দেশনাবলী ও ১০টি পরামর্শ",
    videoUrl: "https://www.youtube.com/embed/ie10xdIMJes",
    sourceUrl: "https://sites.google.com/view/ieltserading-/home",
    documentSummary: "সময়সীমা (৬০ মিনিট, অতিরিক্ত সময় নেই), কঠোর শব্দসীমা, নেগেটিভ মার্কিং নেই, বানান ও একবচন-বহুবচন সতর্কতা এবং সেরা স্কোরের ১০টি পরামর্শ (Skimming, Scanning, Context Clues, Keywords, Synonyms/Paraphrasing, ২০ মিনিট/প্যাসেজ, T/F/NG vs Y/N/NG, প্রশ্ন আগে পড়া, The Guardian/BBC News, প্রথম-শেষ বাক্য ও মক টেস্ট)।",
    questions: buildFiftyMcqBank(
      PRACTICE_L1_SEEDS,
      "Lecture 01 IELTS Reading Guidelines",
      "Study the video lecture and Bengali guidelines carefully before answering 5 random MCQs."
    ),
  },
  {
    id: "practice_02",
    category: "practice",
    number: 2,
    title: "Video Lecture 02: True/False/Not Given & Matching Headings",
    videoUrl: "https://www.youtube.com/embed/aqz-KE-bpKQ",
    sourceUrl: "https://ielts.org/take-a-test/preparation-resources",
    documentSummary: "Explains the exact distinction between FALSE and NOT GIVEN, qualifier traps (only, always, mostly), and how to match paragraph main ideas with headings.",
    questions: buildFiftyMcqBank(
      PRACTICE_L2_SEEDS,
      "Lecture 02 T/F/NG & Headings",
      "Distinguish contradiction (FALSE) from missing information (NOT GIVEN) carefully."
    ),
  },
  // ADDITIONAL PRACTICE
  {
    id: "additional_01",
    category: "additional",
    number: 1,
    title: "Additional Practice 01: Academic Vocabulary & Paraphrasing",
    videoUrl: "https://www.youtube.com/embed/tgbNymZ7vqY",
    sourceUrl: "https://ielts.org/take-a-test/test-types/ielts-academic-test",
    documentSummary: "Focused practice on high-frequency IELTS Reading synonyms, tone analysis, context-clue decoding, and paraphrased trend expressions.",
    questions: buildFiftyMcqBank(
      ADDITIONAL_L1_SEEDS,
      "Additional 01 Vocabulary & Paraphrasing",
      "Recognize academic synonyms and paraphrases instead of searching for exact word matches."
    ),
  },
  {
    id: "additional_02",
    category: "additional",
    number: 2,
    title: "Additional Practice 02: Inference, Cohesion & Reference Words",
    videoUrl: "https://www.youtube.com/embed/M7lc1UVf-VE",
    sourceUrl: "https://ielts.org/take-a-test/preparation-resources",
    documentSummary: "Drills linking words (however, consequently, despite), pronoun references, and drawing evidence-backed inferences from complex academic paragraphs.",
    questions: buildFiftyMcqBank(
      PRACTICE_L2_SEEDS.slice(0, 6),
      "Additional 02 Inference & Cohesion",
      "Track cohesive markers and pronouns to make accurate logical inferences."
    ),
  },
  // MODEL TEST
  {
    id: "model_01",
    category: "model",
    number: 1,
    title: "Model Test 01: IELTS Reading Full Simulation",
    videoUrl: "https://www.youtube.com/embed/ScMzIvxBSi4",
    sourceUrl: "https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-reading",
    documentSummary: "Exam-condition simulation drawn from a 50-question pool covering instructions, word limits, sentence completion, and multi-paragraph comprehension.",
    questions: buildFiftyMcqBank(
      MODEL_L1_SEEDS,
      "Model Test 01 Simulation",
      "Apply strict pacing and word-limit discipline under real IELTS Reading conditions."
    ),
  },
  {
    id: "model_02",
    category: "model",
    number: 2,
    title: "Model Test 02: High-Band Speed & Accuracy Challenge",
    videoUrl: "https://www.youtube.com/embed/jNQXAC9IVRw",
    sourceUrl: "https://ielts.org/take-a-test/preparation-resources",
    documentSummary: "Advanced Band 7–9 IELTS Reading drills testing nuanced author views, distractors, and rapid elimination under the 80% pass threshold.",
    questions: buildFiftyMcqBank(
      PRACTICE_L1_SEEDS.slice(0, 5),
      "Model Test 02 High-Band Challenge",
      "Eliminate subtle distractors and verify every claim directly against the passage."
    ),
  },
  // MULTI-MODULE EXPANSION TRACKS (WRITING, SPEAKING, LISTENING, PHONETICS)
  {
    id: "writing_01",
    category: "writing",
    number: 1,
    title: "IELTS Writing Lecture 01: Task 1 & Task 2 Essay Structure",
    videoUrl: "https://www.youtube.com/embed/ie10xdIMJes",
    sourceUrl: "https://sites.google.com/view/massbdieltspte/core-database-ielts",
    documentSummary: "Covers IELTS Writing Task 1 overview writing, Task 2 thesis statements, paragraph coherence, lexical resource, and grammar accuracy.",
    questions: buildFiftyMcqBank(
      [
        { q: "How many total minutes are given for IELTS Writing (Task 1 + Task 2)?", options: ["45 minutes", "60 minutes", "75 minutes", "90 minutes"], answer: 1, skill: "Exam Format", explanation: "IELTS Writing gives 60 minutes total (recommended: 20m Task 1, 40m Task 2)." },
        { q: "What is the minimum word count for IELTS Writing Task 2?", options: ["100 words", "150 words", "250 words", "350 words"], answer: 2, skill: "Word Count", explanation: "Task 2 requires at least 250 words and carries twice the weight of Task 1." },
        { q: "What is the minimum word count for IELTS Writing Task 1?", options: ["100 words", "150 words", "200 words", "250 words"], answer: 1, skill: "Word Count", explanation: "Task 1 requires at least 150 words." },
      ],
      "IELTS Writing Task 1 & Task 2",
      "Master Task Response, Coherence & Cohesion, Lexical Resource, and Grammar."
    ),
  },
  {
    id: "speaking_01",
    category: "speaking",
    number: 1,
    title: "IELTS Speaking Lecture 01: Fluency, Part 2 Cue Card & Part 3",
    videoUrl: "https://www.youtube.com/embed/ie10xdIMJes",
    sourceUrl: "https://sites.google.com/view/massbdieltspte/core-database-ielts",
    documentSummary: "Guides candidates through Speaking Part 1 introductions, Part 2 1-minute prep + 2-minute talk, and Part 3 analytical discussion.",
    questions: buildFiftyMcqBank(
      [
        { q: "How long do you get to prepare notes before speaking in IELTS Speaking Part 2 (Cue Card)?", options: ["30 seconds", "1 minute", "2 minutes", "3 minutes"], answer: 1, skill: "Exam Format", explanation: "Candidates get 1 minute to prepare and up to 2 minutes to speak." },
        { q: "How many parts are in the IELTS Speaking test?", options: ["2 parts", "3 parts", "4 parts", "5 parts"], answer: 1, skill: "Exam Format", explanation: "IELTS Speaking consists of Part 1, Part 2 (Cue Card), and Part 3 (Discussion)." },
        { q: "Which criterion evaluates smooth natural speech without excessive hesitation?", options: ["Fluency and Coherence", "Spelling", "Word Limit", "Handwriting"], answer: 0, skill: "Band Criteria", explanation: "Fluency and Coherence scores how naturally and logically you speak." },
      ],
      "IELTS Speaking Fluency & Cue Card",
      "Speak naturally with clear ideas, varied vocabulary, and confident pronunciation."
    ),
  },
  {
    id: "listening_01",
    category: "listening",
    number: 1,
    title: "IELTS Listening Lecture 01: Signposting, Distractors & Spelling",
    videoUrl: "https://www.youtube.com/embed/ie10xdIMJes",
    sourceUrl: "https://sites.google.com/view/massbdieltspte/core-database-ielts",
    documentSummary: "Covers the 4 IELTS Listening sections, predicting answers before audio plays, spotting speaker corrections, and spelling accuracy.",
    questions: buildFiftyMcqBank(
      [
        { q: "How many questions are there in total in the IELTS Listening test?", options: ["20", "30", "40", "50"], answer: 2, skill: "Exam Format", explanation: "IELTS Listening has 40 questions across 4 sections." },
        { q: "In paper-based IELTS Listening, how much extra time is given to transfer answers?", options: ["No extra time", "5 minutes", "10 minutes", "15 minutes"], answer: 2, skill: "Exam Format", explanation: "Paper-based Listening gives 10 extra minutes to transfer answers carefully." },
        { q: "Why must you listen carefully for words like 'actually' or 'sorry, I meant'?", options: ["They often signal a distractor correction with the real answer", "They mark the end of the test", "They mean skip the question", "They are never tested"], answer: 0, skill: "Distractors", explanation: "Speakers frequently correct themselves; the corrected info is usually the answer." },
      ],
      "IELTS Listening Sections & Distractors",
      "Track signposting language and verify spelling & singular-plural accuracy."
    ),
  },
  {
    id: "phonetics_01",
    category: "phonetics",
    number: 1,
    title: "Phonetics Lecture 01: IPA Sounds, Word Stress & Intonation",
    videoUrl: "https://www.youtube.com/embed/ie10xdIMJes",
    sourceUrl: "https://sites.google.com/view/massbdieltspte/core-database-ielts",
    documentSummary: "Builds clear English pronunciation through vowel/consonant accuracy, syllable stress, connected speech, and natural intonation patterns.",
    questions: buildFiftyMcqBank(
      [
        { q: "What does 'IPA' stand for in English Phonetics?", options: ["International Phonetic Alphabet", "Internet Protocol Address", "IELTS Practice Assessment", "Internal Pronunciation Aid"], answer: 0, skill: "Phonetics", explanation: "IPA stands for the International Phonetic Alphabet." },
        { q: "What is 'word stress' in English pronunciation?", options: ["Speaking with more force and clarity on one syllable of a word", "Whispering every vowel", "Reading silently", "Pausing after every letter"], answer: 0, skill: "Stress", explanation: "English words highlight a stressed syllable with higher pitch, length, and loudness." },
        { q: "Which feature helps spoken English sound smooth and natural between words?", options: ["Connected speech / linking", "Pausing for 2 seconds between every word", "Dropping all consonants", "Speaking in monotone"], answer: 0, skill: "Connected Speech", explanation: "Linking sounds smoothly improves intelligibility and fluency scores." },
      ],
      "English Phonetics & Pronunciation",
      "Practice clear vowel/consonant sounds, word stress, and natural intonation."
    ),
  },
];
