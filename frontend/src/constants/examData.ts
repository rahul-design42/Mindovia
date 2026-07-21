export const EXAM_DATA: Record<string, { exams: string[]; stages: string[] }> = {
  "UPSC": {
    exams: ["UPSC Civil Services (IAS/IPS/IFS)", "UPSC CAPF", "UPSC CDS", "UPSC NDA", "UPSC EPFO", "UPSC CMS", "UPSC IES/ESE", "UPSC Geo-Scientist", "Other UPSC Exam"],
    stages: ["Prelims", "Mains", "Interview"]
  },
  "State PSC": {
    exams: ["UPPSC", "BPSC", "MPPSC", "RPSC", "HPSC", "JPSC", "UKPSC", "MPSC", "KPSC", "TNPSC", "APPSC", "TSPSC", "Other State PSC"],
    stages: ["Prelims", "Mains", "Interview"]
  },
  "SSC": {
    exams: ["SSC CGL", "SSC CHSL", "SSC CPO", "SSC MTS", "SSC GD", "SSC JE", "SSC Stenographer", "SSC Selection Posts", "Other SSC Exam"],
    stages: ["Tier 1", "Tier 2", "Tier 3", "Document Verification"]
  },
  "Banking": {
    exams: ["SBI PO", "SBI Clerk", "IBPS PO", "IBPS Clerk", "IBPS RRB PO", "IBPS RRB Clerk", "RBI Grade B", "RBI Assistant", "NABARD Grade A", "LIC AAO", "Other Banking Exam"],
    stages: ["Prelims", "Mains", "Interview"]
  },
  "Railways": {
    exams: ["RRB NTPC", "RRB Group D", "RRB JE", "RRB ALP", "RPF SI", "RPF Constable", "Other Railway Exam"],
    stages: ["CBT 1", "CBT 2", "CBAT", "Document Verification"]
  },
  "Engineering": {
    exams: ["GATE CSE", "GATE ECE", "GATE EE", "GATE ME", "GATE CE", "GATE DA", "Other GATE Branch"],
    stages: ["Concept Building", "Practice Phase", "Mock Phase", "Revision"]
  },
  "MBA": {
    exams: ["CAT", "XAT", "SNAP", "NMAT", "CMAT", "MAT", "IIFT", "Other MBA Exam"],
    stages: ["Foundation", "Mock Phase", "Revision", "Interview Preparation"]
  },
  "Law": {
    exams: ["CLAT UG", "CLAT PG", "AILET", "Judiciary Services", "Other Law Exam"],
    stages: ["Foundation", "Mock Phase", "Revision"]
  },
  "Medical": {
    exams: ["NEET UG", "NEET PG", "INI-CET", "FMGE", "Other Medical Exam"],
    stages: ["Foundation", "Intensive Preparation", "Mock Phase", "Revision"]
  },
  "Engineering Entrance": {
    exams: ["JEE Main", "JEE Advanced", "BITSAT", "VITEEE", "COMEDK", "Other Entrance Exam"],
    stages: ["Foundation", "Intensive Preparation", "Mock Phase", "Revision"]
  },
  "Defence": {
    exams: ["NDA", "CDS", "AFCAT", "Agniveer", "Coast Guard", "Other Defence Exam"],
    stages: ["Written Exam", "SSB/Interview", "Medical", "Merit List"]
  },
  "Teaching": {
    exams: ["CTET", "UPTET", "REET", "KVS", "NVS", "DSSSB Teaching", "Other Teaching Exam"],
    stages: ["Paper 1", "Paper 2", "Interview"]
  },
  "Commerce": {
    exams: ["CA Foundation", "CA Intermediate", "CA Final", "CS Executive", "CS Professional", "CMA Foundation", "CMA Intermediate", "CMA Final", "Other Commerce Exam"],
    stages: ["Group 1", "Group 2", "Both Groups", "Articleship"]
  },
  "Insurance": {
    exams: ["LIC AAO", "LIC ADO", "NIACL AO", "UIIC AO", "Other Insurance Exam"],
    stages: ["Prelims", "Mains", "Interview"]
  },
  "Police": {
    exams: ["State Police SI", "State Police Constable", "CAPF", "Delhi Police", "Other Police Exam"],
    stages: ["Written Test", "Physical Standard Test (PST)", "Physical Endurance Test (PET)", "Medical"]
  },
  "Other": {
    exams: ["Custom Exam Name"],
    stages: ["Preparation", "Revision", "Mock Phase"]
  }
};
