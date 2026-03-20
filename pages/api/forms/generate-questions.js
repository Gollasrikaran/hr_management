import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { attributes } = req.body || {};
    if (!attributes || typeof attributes !== 'string' || attributes.trim().length === 0) {
      return res.status(400).json({ message: 'Attributes text is required' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ message: 'Gemini API Key is missing.' });
    }

    const safeName = 'the person';
    const systemPrompt = `You are an assistant that generates evaluation questions from performance attributes.

Instructions:
- Input: a list of performance attributes.
- Output: ONLY a valid JSON object with a "suggestions" array.
- Each element in "suggestions" must have:
  - "question_text": one specific, open-ended question.
  - "question_type": always "long_text".
- The question MUST:
  - Ask about measurable outcomes, actions taken, evidence, and impact during the month.
  - Expand the attribute into a meaningful question, not just restate it.
- Do NOT return any text outside the JSON.
- Do NOT combine multiple attributes into one question. Each attribute = one question.
- Note: For audio questions, use "audio" as question_type if you want to allow voice responses.`;

    const userContent = `Attributes:\n${attributes}\n\nGenerate concise, clear questions.`;

    const body = {
      contents: [
        { parts: [{ text: `${systemPrompt}\n\n${userContent}` }] }
      ],
      generationConfig: {
        response_mime_type: 'application/json'
      }
    };

    const resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      const text = await resp.text();
      return res.status(resp.status).json({ message: 'Gemini error', error: text });
    }

    const data = await resp.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    try { console.log('Gemini raw (first 500 chars):', String(raw).slice(0, 500)); } catch (_) {}

    // Parse object.suggestions or array fallback
    let suggestions = [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        suggestions = parsed;
      } else if (parsed && Array.isArray(parsed.suggestions)) {
        suggestions = parsed.suggestions;
      }
    } catch (e) {
      // Try to extract JSON object
      const objMatch = raw.match(/\{[\s\S]*\}/);
      if (objMatch) {
        try {
          const parsed = JSON.parse(objMatch[0]);
          if (Array.isArray(parsed?.suggestions)) suggestions = parsed.suggestions;
        } catch (_) {}
      }
      if (suggestions.length === 0) {
        const arrMatch = raw.match(/\[[\s\S]*\]/);
        if (arrMatch) {
          try {
            const arr = JSON.parse(arrMatch[0]);
            if (Array.isArray(arr)) suggestions = arr;
          } catch (_) {}
        }
      }
    }

    // Fallback: if model returned nothing parseable, derive simple questions from attributes
    if (!suggestions || suggestions.length === 0) {
      const items = String(attributes)
        .split(/\n|,/)
        .map(s => s.trim())
        .filter(Boolean)
        .slice(0, 20);
      if (items.length > 0) {
        suggestions = items.map(item => ({
          attribute: item,
          question_text: `Can you share how ${safeName} handled ${item} this month? Include measurable outcomes, actions taken, evidence, and overall impact.`,
          question_type: 'long_text'
        }));
      }
    }

    return res.status(200).json({ suggestions });
  } catch (error) {
    console.error('generate-questions API error:', error);
    return res.status(500).json({ message: 'Failed to generate questions', error: error.message });
  }
}


