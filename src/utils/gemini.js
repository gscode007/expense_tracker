import { GoogleGenerativeAI } from '@google/generative-ai';

export const CATEGORIES = [
  'Junk Food',
  'Transport',
  'Shopping',
  'necessities',
  'Entertainment',
  'Healthy Food',
  'Other',
];

export async function classifyExpense(description) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) return 'Other';

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `Choose exactly one category from this list:
${CATEGORIES.join(', ')}

Expense description: "${description}"

Respond with ONLY the category name.
Keep in mind that coffee is considered a part of necessities.`;

    const result = await model.generateContent(prompt);
    const category = result.response.text().trim();
    return CATEGORIES.includes(category) ? category : 'Other';
  } catch (e) {
    console.error('Classification error:', e);
    return 'Other';
  }
}
