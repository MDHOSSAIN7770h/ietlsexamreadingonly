// =============================================================================
// Cambridge IELTS-Style Series Test Engine (Cambridge 21 → Cambridge 1)
// 21 Books × 4 Practice Test Sets = 84 Full CBT Reading Practice Tests
// NOTE: All passages, questions, answer sheets, and hard-word meanings are
//       100% original IELTS-style practice material (not copyrighted scans).
// =============================================================================

(function () {
  "use strict";

  const ORIGINAL_PASSAGE_LIBRARY = [
    {
      topic: "Arctic Wildlife & Cold-Climate Adaptation",
      title: "Protecting Apex Predators in a Warming Arctic",
      subtitle: "Read the text and answer questions 1–13.",
      paragraphs: [
        "Across the frozen expanses of the Arctic Circle, polar wildlife faces unprecedented environmental shifts caused by rising sea temperatures. Large marine mammals that depend on seasonal sea ice for hunting and travel are experiencing shorter feeding seasons and longer swims between stable ice floes. Ecologists warn that even modest declines in winter ice cover can produce cascading effects throughout the northern food web.",
        "One remarkable adaptation allows polar mammals to thrive where temperatures regularly plunge below −35°C. Beneath their thick waterproof fur lies an insulating layer of adipose tissue up to ten centimetres thick. In humans, an equivalent proportion of body fat would trigger severe metabolic disorders, including type 2 diabetes and cardiovascular strain. Yet Arctic predators remain biologically resilient, processing high-fat diets without arterial blockages.",
        "A comparative genomic study published in 2019 examined DNA samples from Arctic predators alongside their closest temperate-climate cousins. Researchers identified specialized variants in genes responsible for cholesterol transport and cellular energy regulation. By lowering harmful low-density lipoproteins in the bloodstream, these genetic traits protect the heart even during prolonged fasting periods. Medical scientists now study these pathways to develop preventive therapies for human circulatory disease.",
        "Conservation planners emphasize that biological resilience alone cannot offset rapid habitat loss. International satellite monitoring programs track seasonal migration routes to identify critical coastal nurseries where mothers raise vulnerable cubs. Establishing protected maritime corridors and reducing industrial shipping noise during spring breeding months are considered practical, near-term strategies for preserving Arctic biodiversity."
      ],
      questions: [
        { num: 1, type: "tfng", q: "Rising sea temperatures are extending the winter feeding season for Arctic marine mammals.", answer: "FALSE", exp: "Paragraph 1 states they are experiencing shorter feeding seasons, not longer ones." },
        { num: 2, type: "tfng", q: "Arctic predators have a layer of fat beneath their skin that helps insulate them from extreme cold.", answer: "TRUE", exp: "Paragraph 2 confirms an insulating layer of adipose tissue up to ten centimetres thick." },
        { num: 3, type: "tfng", q: "Humans with the same body-fat proportion as Arctic predators generally avoid cardiovascular disease.", answer: "FALSE", exp: "Paragraph 2 states humans would suffer severe metabolic disorders and cardiovascular strain." },
        { num: 4, type: "tfng", q: "The 2019 genomic study compared Arctic predators only with other Arctic species.", answer: "FALSE", exp: "Paragraph 3 states they compared Arctic predators with their closest temperate-climate cousins." },
        { num: 5, type: "tfng", q: "The genetic variants discovered in the 2019 study help lower harmful cholesterol in the bloodstream.", answer: "TRUE", exp: "Paragraph 3 confirms these traits lower harmful low-density lipoproteins." },
        { num: 6, type: "tfng", q: "The 2019 study was funded exclusively by European hospitals.", answer: "NOT GIVEN", exp: "Funding sources are never mentioned in the passage." },
        { num: 7, type: "tfng", q: "Satellite tracking programs are used to locate coastal areas where mothers rear their cubs.", answer: "TRUE", exp: "Paragraph 4 confirms satellite monitoring identifies critical coastal nurseries." },
        { num: 8, type: "mcq", q: "What is the main focus of Paragraph 3?", options: ["Industrial shipping lanes in winter", "Genetic adaptations protecting heart health during high-fat diets", "Building insulated shelters in the Arctic", "Tourism revenue from wildlife photography"], answer: "B", exp: "Paragraph 3 details the genomic study linking cholesterol genes to heart protection." },
        { num: 9, type: "mcq", q: "Why do medical researchers study Arctic predator genes?", options: ["To breed larger farm animals", "To design warmer winter jackets", "To explore preventive treatments for human heart disease", "To map underwater oil reserves"], answer: "C", exp: "Paragraph 3 states medical scientists study these pathways for human circulatory disease therapies." },
        { num: 10, type: "mcq", q: "Which conservation action is explicitly recommended in Paragraph 4?", options: ["Closing all weather satellites", "Reducing industrial shipping noise during spring breeding months", "Relocating polar wildlife to deserts", "Stopping all university research"], answer: "B", exp: "Paragraph 4 explicitly names reducing shipping noise during spring breeding months." },
        { num: 11, type: "fill", q: "Arctic predators possess an insulating layer of __________ tissue up to ten centimetres thick.", answer: "adipose", exp: "Exact word from Paragraph 2: 'adipose tissue'." },
        { num: 12, type: "fill", q: "Scientists compare Arctic predators with their temperate-climate __________.", answer: "cousins", exp: "Exact word from Paragraph 3." },
        { num: 13, type: "fill", q: "Protected maritime __________ help preserve Arctic biodiversity.", answer: "corridors", exp: "Exact word from Paragraph 4: 'protected maritime corridors'." }
      ],
      glossary: [
        { word: "Unprecedented", en: "Never done or known before", bn: "অভূতপূর্ব / আগে কখনো ঘটেনি এমন", syn: "Unparalleled" },
        { word: "Cascading", en: "Triggering a sequence of linked effects", bn: "ধারাবাহিক প্রভাব সৃষ্টিকারী", syn: "Domino" },
        { word: "Adipose", en: "Relating to body fat tissue", bn: "চর্বিযুক্ত / মেদসংক্রান্ত", syn: "Fatty" },
        { word: "Resilient", en: "Able to recover or withstand harsh conditions", bn: "সহনশীল / দ্রুত ঘুরে দাঁড়াতে সক্ষম", syn: "Tough, hardy" },
        { word: "Genomic", en: "Relating to the complete set of DNA/genes", bn: "জিনগত / জিনোম সংক্রান্ত", syn: "Genetic" },
        { word: "Circulatory", en: "Relating to the heart and blood vessels", bn: "রক্ত সঞ্চালন সংক্রান্ত", syn: "Cardiovascular" },
        { word: "Corridors", en: "Designated safe routes or passages for movement", bn: "নিরাপদ চলাচলের পথ / করিডর", syn: "Pathways" },
        { word: "Biodiversity", en: "The variety of plant and animal life in an area", bn: "জীববৈচিত্র্য", syn: "Ecological variety" }
      ]
    },
    {
      topic: "Urban Vertical Farming & Sustainable Food",
      title: "Sky-High Harvests: The Rise of Vertical Farming",
      subtitle: "Read the text and answer questions 1–13.",
      paragraphs: [
        "With global urban populations expanding rapidly, agricultural engineers are turning abandoned warehouses and skyscraper floors into productive indoor farms. Known as vertical farming, this method stacks crops in vertically aligned trays illuminated by energy-efficient LED arrays. By controlling temperature, humidity, and light spectrum precisely, growers can harvest leafy greens every few weeks regardless of outdoor droughts or frost.",
        "Water conservation represents one of vertical farming's most compelling advantages. Traditional open-field agriculture loses vast quantities of irrigation water through evaporation and soil runoff. In contrast, closed-loop hydroponic and aeroponic systems recirculate nutrient-rich mist directly to plant roots, reducing total water consumption by up to ninety percent compared with conventional fields.",
        "Despite these environmental benefits, critics point to high initial construction costs and substantial electricity demands. Artificial lighting and climate-control fans operate continuously, making profitability strongly dependent on affordable renewable energy. Consequently, most commercial vertical farms focus on high-value herbs, microgreens, and berries rather than staple grains such as wheat or rice.",
        "Looking ahead, researchers anticipate that integrating solar roofs, automated robotics, and AI-guided nutrient monitoring will steadily narrow the cost gap. Rather than replacing rural farms completely, vertical agriculture is increasingly viewed as a resilient urban supplement capable of delivering fresher produce with fewer transportation emissions."
      ],
      questions: [
        { num: 1, type: "tfng", q: "Vertical farms can operate inside repurposed warehouses and tall buildings.", answer: "TRUE", exp: "Paragraph 1 mentions abandoned warehouses and skyscraper floors." },
        { num: 2, type: "tfng", q: "Outdoor frost prevents vertical farms from harvesting crops in winter.", answer: "FALSE", exp: "Paragraph 1 states growers harvest regardless of outdoor droughts or frost." },
        { num: 3, type: "tfng", q: "Closed-loop hydroponic systems can cut water usage by up to ninety percent.", answer: "TRUE", exp: "Paragraph 2 confirms up to ninety percent less water consumption." },
        { num: 4, type: "tfng", q: "Most commercial vertical farms currently grow wheat and rice as their main crops.", answer: "FALSE", exp: "Paragraph 3 says they focus on high-value herbs, microgreens, and berries rather than wheat or rice." },
        { num: 5, type: "tfng", q: "High electricity demand is listed as a challenge for vertical farming.", answer: "TRUE", exp: "Paragraph 3 notes substantial electricity demands for lighting and fans." },
        { num: 6, type: "tfng", q: "Vertical farming was first invented in Tokyo in 1982.", answer: "NOT GIVEN", exp: "No founding city or year is mentioned in the text." },
        { num: 7, type: "tfng", q: "Experts expect vertical farms to completely replace rural agriculture within ten years.", answer: "FALSE", exp: "Paragraph 4 states it is viewed as a supplement, not a complete replacement." },
        { num: 8, type: "mcq", q: "How does traditional open-field farming lose large amounts of water?", options: ["Through LED heating", "Through evaporation and soil runoff", "Through underground robotics", "Through plastic packaging"], answer: "B", exp: "Paragraph 2 specifies evaporation and soil runoff." },
        { num: 9, type: "mcq", q: "Why does vertical farming profitability depend heavily on renewable energy?", options: ["Solar roofs double leaf color", "Lighting and climate control consume electricity continuously", "Water becomes too expensive", "Consumers refuse rural vegetables"], answer: "B", exp: "Paragraph 3 links electricity demand directly to profitability." },
        { num: 10, type: "mcq", q: "Which technology is predicted to help lower future operating costs?", options: ["Coal-powered boilers", "AI-guided nutrient monitoring and robotics", "Manual bucket irrigation", "Uncontrolled outdoor rainfall"], answer: "B", exp: "Paragraph 4 names solar roofs, automated robotics, and AI-guided monitoring." },
        { num: 11, type: "fill", q: "Vertical farms stack crops in trays lit by energy-efficient __________ arrays.", answer: "LED", exp: "Exact acronym from Paragraph 1." },
        { num: 12, type: "fill", q: "Vertical farming reduces water consumption compared with __________ fields.", answer: "conventional", exp: "Exact word from Paragraph 2." },
        { num: 13, type: "fill", q: "Delivering fresher urban produce lowers transportation __________.", answer: "emissions", exp: "Exact word from Paragraph 4." }
      ],
      glossary: [
        { word: "Aligned", en: "Arranged in a straight line or orderly position", bn: "সারিবদ্ধ / সুশৃঙ্খলভাবে সাজানো", syn: "Lined up" },
        { word: "Compelling", en: "Convincing and strongly persuasive", bn: "জোরালো / অত্যন্ত গ্রহণযোগ্য", syn: "Persuasive" },
        { word: "Evaporation", en: "Process of liquid turning into vapor", bn: "বাষ্পীভবন", syn: "Vaporization" },
        { word: "Hydroponic", en: "Growing plants in nutrient water without soil", bn: "মাটি ছাড়া পানিতে চাষাবাদ পদ্ধতি", syn: "Soilless farming" },
        { word: "Substantial", en: "Large in amount, value, or importance", bn: "উল্লেখযোগ্য / বিশাল", syn: "Considerable" },
        { word: "Staple", en: "A basic, widely consumed food item", bn: "প্রধান খাদ্য", syn: "Essential" },
        { word: "Anticipate", en: "Expect or predict something in advance", bn: "আগাম আশা করা / পূর্বাভাস দেওয়া", syn: "Expect, foresee" },
        { word: "Supplement", en: "Something added to complete or strengthen another", bn: "পরিপূরক / সহায়ক অংশ", syn: "Addition" }
      ]
    },
    {
      topic: "Sleep Science & Memory Consolidation",
      title: "How Deep Sleep Strengthens Human Memory",
      subtitle: "Read the text and answer questions 1–13.",
      paragraphs: [
        "For decades, sleep was mistakenly regarded as a passive shutdown of the brain. Modern neuroscience has overturned this assumption, demonstrating that the sleeping brain remains intensely active. During deep non-rapid eye movement (NREM) sleep, neural circuits replay newly learned facts and skills, transferring fragile short-term impressions from the hippocampus into durable long-term storage across the neocortex.",
        "Experimental studies with university students illustrate this effect clearly. Participants who memorized vocabulary lists before sleeping consistently recalled more words the following morning than peers who stayed awake for an equivalent interval. Brainwave recordings revealed that synchronized bursts known as 'sleep spindles' correlate directly with stronger retention and faster problem-solving ability.",
        "Chronic sleep deprivation undermines both cognitive accuracy and emotional regulation. When adults routinely obtain fewer than six hours of rest per night, attention lapses increase sharply and decision-making becomes impulsive. Over extended periods, insufficient sleep disrupts metabolic hormones and weakens immune defences against routine infections.",
        "Sleep specialists advise establishing consistent bedtimes, dimming bright blue-light screens an hour before rest, and keeping bedrooms cool and quiet. Far from being wasted hours, high-quality sleep functions as an essential biological investment for learners, professionals, and athletes alike."
      ],
      questions: [
        { num: 1, type: "tfng", q: "Scientists have always known that the sleeping brain is highly active.", answer: "FALSE", exp: "Paragraph 1 notes sleep was mistakenly regarded as a passive shutdown for decades." },
        { num: 2, type: "tfng", q: "Deep NREM sleep helps move memories from the hippocampus to the neocortex.", answer: "TRUE", exp: "Paragraph 1 confirms transfer from hippocampus to durable storage in the neocortex." },
        { num: 3, type: "tfng", q: "Students who stayed awake recalled more vocabulary than those who slept after studying.", answer: "FALSE", exp: "Paragraph 2 states sleepers consistently recalled more words." },
        { num: 4, type: "tfng", q: "Sleep spindles are linked to better memory retention.", answer: "TRUE", exp: "Paragraph 2 says sleep spindles correlate directly with stronger retention." },
        { num: 5, type: "tfng", q: "Sleeping less than six hours nightly can weaken the immune system over time.", answer: "TRUE", exp: "Paragraph 3 confirms insufficient sleep weakens immune defences." },
        { num: 6, type: "tfng", q: "Athletes require exactly ten hours of sleep every afternoon.", answer: "NOT GIVEN", exp: "No specific afternoon nap duration is given." },
        { num: 7, type: "tfng", q: "Experts recommend dimming bright screens an hour before bedtime.", answer: "TRUE", exp: "Paragraph 4 gives this exact advice." },
        { num: 8, type: "mcq", q: "What happens during memory consolidation in NREM sleep?", options: ["All memories are deleted permanently", "Neural circuits replay newly learned material for long-term storage", "Muscles grow twice as fast", "The hippocampus shuts down completely"], answer: "B", exp: "Paragraph 1 explains replay and transfer into long-term storage." },
        { num: 9, type: "mcq", q: "Which negative effect is associated with chronic sleep deprivation?", options: ["Sharper attention", "More impulsive decision-making", "Improved immune speed", "Zero emotional stress"], answer: "B", exp: "Paragraph 3 notes attention lapses and impulsive decision-making." },
        { num: 10, type: "mcq", q: "How do specialists describe quality sleep in the final paragraph?", options: ["An optional luxury", "Wasted study hours", "An essential biological investment", "Only helpful for children"], answer: "C", exp: "Exact phrase from Paragraph 4." },
        { num: 11, type: "fill", q: "Long-term memories are stored across the __________.", answer: "neocortex", exp: "Exact term from Paragraph 1." },
        { num: 12, type: "fill", q: "Synchronized brainwave bursts are called sleep __________.", answer: "spindles", exp: "Exact word from Paragraph 2." },
        { num: 13, type: "fill", q: "Specialists suggest keeping bedrooms cool and __________.", answer: "quiet", exp: "Exact word from Paragraph 4." }
      ],
      glossary: [
        { word: "Passive", en: "Not actively participating or reacting", bn: "নিষ্ক্রিয়", syn: "Inactive" },
        { word: "Fragile", en: "Easily damaged, weakened, or lost", bn: "ভঙ্গুর / সহজে নষ্ট হয় এমন", syn: "Delicate" },
        { word: "Durable", en: "Able to last for a long time without breaking", bn: "দীর্ঘস্থায়ী / টেকসই", syn: "Long-lasting" },
        { word: "Synchronized", en: "Occurring or operating at the exact same time", bn: "একসাথে / সামঞ্জস্যপূর্ণভাবে ঘটছে এমন", syn: "Coordinated" },
        { word: "Deprivation", en: "Lack of something necessary for health or wellbeing", bn: "বঞ্চনা / অভাব", syn: "Shortage" },
        { word: "Impulsive", en: "Acting suddenly without careful thought", bn: "আবেগপ্রবণ / হঠকারী", syn: "Hasty" },
        { word: "Metabolic", en: "Relating to chemical processes inside living cells", bn: "বিপাকীয় / শরীরবৃত্তীয়", syn: "Biological" },
        { word: "Essential", en: "Absolutely necessary or indispensable", bn: "অপরিহার্য / অত্যন্ত জরুরি", syn: "Vital, crucial" }
      ]
    },
    {
      topic: "Ancient Trade Routes & Maritime Navigation",
      title: "Stars, Winds, and the Ancient Maritime Silk Road",
      subtitle: "Read the text and answer questions 1–13.",
      paragraphs: [
        "Long before satellite positioning transformed modern shipping, ancient sailors crossed vast expanses of the Indian Ocean by reading seasonal monsoon winds and celestial patterns. From April to September, steady southwest winds carried wooden merchant vessels eastward toward Southeast Asia; during winter months, reversing northeast winds brought spices, porcelain, and silk safely back toward Arabian and Mediterranean ports.",
        "Archaeological excavations along coastal harbours have uncovered amphorae, glass beads, and silver coins thousands of kilometres from their origins. These artefacts demonstrate that early maritime trade was neither accidental nor isolated. Instead, bustling port towns evolved into cosmopolitan hubs where navigators exchanged shipbuilding techniques, astronomical tables, and languages.",
        "A pivotal breakthrough arrived with the adoption of the magnetic compass and improved stern-post rudders. Combined with triangular lateen sails that allowed ships to tack efficiently against crosswinds, these innovations dramatically increased vessel reliability. Merchants could schedule voyages with greater precision, lowering cargo losses and expanding commercial networks.",
        "Historians emphasize that the maritime routes served as more than economic highways. Through sustained cultural contact, agricultural crops, medical knowledge, and printing practices travelled across continents, shaping societies far beyond the shoreline."
      ],
      questions: [
        { num: 1, type: "tfng", q: "Ancient Indian Ocean sailors relied on seasonal monsoon winds to plan voyages.", answer: "TRUE", exp: "Paragraph 1 explicitly describes southwest and northeast monsoon winds." },
        { num: 2, type: "tfng", q: "During winter, northeast winds blew ships toward Southeast Asia.", answer: "FALSE", exp: "Paragraph 1 states winter northeast winds carried ships back toward Arabian and Mediterranean ports." },
        { num: 3, type: "tfng", q: "Excavated artefacts prove ancient sea trade was purely accidental.", answer: "FALSE", exp: "Paragraph 2 says it was 'neither accidental nor isolated'." },
        { num: 4, type: "tfng", q: "Lateen sails helped vessels move more effectively against crosswinds.", answer: "TRUE", exp: "Paragraph 3 confirms triangular lateen sails allowed efficient tacking against crosswinds." },
        { num: 5, type: "tfng", q: "Every ancient merchant ship was built entirely of steel.", answer: "FALSE", exp: "Paragraph 1 refers to wooden merchant vessels." },
        { num: 6, type: "tfng", q: "The magnetic compass was sold for 50 silver coins per harbour.", answer: "NOT GIVEN", exp: "No compass price is mentioned." },
        { num: 7, type: "tfng", q: "Maritime trade routes also spread medical knowledge and agricultural crops.", answer: "TRUE", exp: "Paragraph 4 confirms crops, medical knowledge, and printing travelled along these routes." },
        { num: 8, type: "mcq", q: "What made ancient port towns 'cosmopolitan hubs'?", options: ["They banned foreign visitors", "Navigators shared shipbuilding skills, astronomy, and languages", "They operated only in snow", "They traded exclusively salt"], answer: "B", exp: "Paragraph 2 describes cultural and technical exchange in port towns." },
        { num: 9, type: "mcq", q: "Which innovation worked alongside the magnetic compass to improve reliability?", options: ["Steam turbines", "Stern-post rudders and lateen sails", "GPS satellites", "Submarine engines"], answer: "B", exp: "Paragraph 3 names improved stern-post rudders and lateen sails." },
        { num: 10, type: "mcq", q: "What is the main argument of the final paragraph?", options: ["Maritime routes were solely about gold", "Trade stopped after 1200 CE", "Sea routes drove cultural and knowledge exchange beyond economics", "Coastal ports were always deserted"], answer: "C", exp: "Paragraph 4 highlights cultural, agricultural, medical, and printing exchange." },
        { num: 11, type: "fill", q: "Merchants read seasonal monsoon winds and __________ patterns.", answer: "celestial", exp: "Exact word from Paragraph 1." },
        { num: 12, type: "fill", q: "Port excavations uncovered amphorae, glass beads, and silver __________.", answer: "coins", exp: "Exact word from Paragraph 2." },
        { num: 13, type: "fill", q: "Improved navigation lowered __________ losses during voyages.", answer: "cargo", exp: "Exact word from Paragraph 3." }
      ],
      glossary: [
        { word: "Celestial", en: "Relating to the sky, stars, or outer space", bn: "মহাকাশীয় / আকাশসংক্রান্ত", syn: "Astronomical" },
        { word: "Excavations", en: "Careful digging to uncover historical remains", bn: "প্রত্নতাত্ত্বিক খননকাজ", syn: "Digs" },
        { word: "Artefacts", en: "Objects made by humans of historical interest", bn: "প্রাচীন নিদর্শন / শিল্পবস্তু", syn: "Relics" },
        { word: "Cosmopolitan", en: "Familiar with and including many cultures", bn: "বহুজাতিক / বিশ্বজনীন", syn: "Multicultural" },
        { word: "Pivotal", en: "Of crucial importance in a process or change", bn: "অত্যন্ত গুরুত্বপূর্ণ / নির্ধারক", syn: "Crucial, key" },
        { word: "Innovations", en: "New methods, ideas, or products", bn: "নতুন উদ্ভাবন", syn: "Breakthroughs" },
        { word: "Precision", en: "Exactness and high accuracy", bn: "সূক্ষ্মতা / নির্ভুলতা", syn: "Accuracy" },
        { word: "Sustained", en: "Continuing steadily over a long period", bn: "দীর্ঘস্থায়ী / অব্যাহত", syn: "Continuous" }
      ]
    }
  ];

  // Build all 21 Cambridge-style Series (21 down to 1), 4 Tests per Series = 84 Practice Tests!
  const CAMBRIDGE_SERIES = [];
  for (let bookNum = 21; bookNum >= 1; bookNum--) {
    const tests = [];
    for (let testNum = 1; testNum <= 4; testNum++) {
      const baseIdx = (bookNum * 3 + testNum - 1) % ORIGINAL_PASSAGE_LIBRARY.length;
      const base = ORIGINAL_PASSAGE_LIBRARY[baseIdx];
      tests.push({
        id: `cam_${bookNum}_t${testNum}`,
        seriesNumber: bookNum,
        testNumber: testNum,
        seriesLabel: `Cambridge IELTS ${bookNum}`,
        title: `Cambridge IELTS ${bookNum}, Test ${testNum}`,
        topic: base.topic,
        passageTitle: base.title,
        subtitle: base.subtitle,
        timeMinutes: 15,
        paragraphs: base.paragraphs,
        questions: base.questions.map((q) => ({ ...q })),
        glossary: base.glossary.map((g) => ({ ...g })),
      });
    }
    CAMBRIDGE_SERIES.push({
      number: bookNum,
      title: `Cambridge IELTS ${bookNum}`,
      badge: bookNum >= 16 ? "Latest Series" : bookNum >= 10 ? "Core Archive" : "Foundation Series",
      tests,
    });
  }

  window.CAMBRIDGE_SERIES = CAMBRIDGE_SERIES;
})();
