export const CATEGORIES = [
  "Travel", "Dining", "Groceries", "Gas", "Delivery", "Streaming",
  "Shopping", "Entertainment", "General", "Transit", "Drugstores",
  "Online Shopping", "Utilities", "Other",
] as const;

type Category = typeof CATEGORIES[number];

// Specific brands come before parent companies (Costco Gas, Uber Eats).
const rules: [Category, RegExp][] = [
  ["Gas", /\b(shell|chevron|exxon(?:mobil)?|mobil|bp|fuel|gas(?:oline)?|sunoco|texaco|valero|arco)\b/i],
  ["Dining", /\b(starbucks|mcdonald|chipotle|dunkin|restaurant|cafe|coffee|pizza|taco|burger|dining|doordash|grubhub|uber\s*eats)/i],
  ["Drugstores", /\b(walgreens|cvs|rite aid|pharmacy|drugstore)\b/i],
  ["Transit", /\b(uber|lyft|metro|mta|amtrak|transit|railway|taxi|toll|parking)\b/i],
  ["Travel", /\b(delta|united|southwest|airlines?|hotel|airbnb|marriott|hilton|flight|travel|expedia)\b/i],
  ["Groceries", /\b(costco|whole\s*foods|trader joe|aldi|kroger|safeway|publix|supermarket|market|grocer)/i],
  ["Streaming", /\b(netflix|spotify|hulu|disney\+|youtube premium|prime video)/i],
  ["Online Shopping", /\b(amazon|amzn|ebay|etsy|shopify)/i],
  ["Utilities", /\b(utilities|electric|water bill|comcast|xfinity|verizon|at&t|internet)\b/i],
  ["Entertainment", /\b(movie|cinema|theatre|theater|concert|ticketmaster|amc)\w*/i],
  ["Delivery", /\b(instacart|delivery)\b/i],
  ["Shopping", /\b(target|walmart|best buy|shopping|store)\b/i],
];

export function categorize(description: string, supplied = ""): Category {
  return CATEGORIES.find(name => name.toLowerCase() === supplied.trim().toLowerCase())
    ?? rules.find(([, pattern]) => pattern.test(description))?.[0]
    ?? "Other";
}
