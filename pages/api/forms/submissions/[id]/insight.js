import { getFormSubmissionById, getFormById, getEmployeeById, getSubmissionInsightBySubmissionId, createSubmissionInsight } from '../../../../../lib/data';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const cookies = req.headers.cookie;
    if (!cookies) return res.status(401).json({ message: 'Not authenticated' });
    const cookieObj = cookies.split(';').reduce((acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      if (key && value) acc[key] = decodeURIComponent(value);
      return acc;
    }, {});
    if (!cookieObj.user) return res.status(401).json({ message: 'User not found' });
    const user = JSON.parse(cookieObj.user);

    const { id } = req.query;
    const submission = await getFormSubmissionById(id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });

    if (
      user.email?.toLowerCase() !== submission.filled_for_email?.toLowerCase() &&
      user.id !== submission.filled_for_id
    ) {
      return res.status(403).json({ message: 'Forbidden: Only the receiver can view the insight.' });
    }

    let insight = await getSubmissionInsightBySubmissionId(id);
    if (insight) {
      return res.status(200).json({ insight: insight.insight_text, cached: true });
    }

    const form = await getFormById(submission.form_id);
    if (!form) return res.status(404).json({ message: 'Form not found' });
    const questions = form.questions || [];
    const answers = submission.answers || {};

    // Build single user message with instruction + multimodal parts
    const parts = [];
    const instruction = `You are a professional HR performance coach. Generate a detailed performance insight report with the following structure for each question/category:

1. [Category Name]

Summary:
- Key points and achievements
- Specific metrics or actions taken
- Notable observations

Analysis:
- Detailed evaluation of performance
- Strengths and areas of concern
- Context and impact assessment

Score: X/10
(Brief justification for the score)

Use a professional tone, be specific with numbers and details when available, and provide actionable insights. If audio is present, first infer its main points (behavior, tone, specifics), then synthesize with any text responses. Focus on concrete examples and measurable outcomes.

Strict scoring policy (remove bias):
- Do not accept statements at face value. Score based ONLY on concrete performance evidence from this month (numbers, outcomes, ownership, impact) present in the responses/audio.
- If evidence is weak, vague, or missing, assign a conservative score and explicitly state: "Insufficient evidence for a higher score this month."
- Avoid leniency/harshness bias. Prefer measurable results over self-reported claims, tone, or intent.
- Penalize contradictions or unverifiable claims; reward specific metrics, artifacts delivered, and demonstrable impact.`;
    parts.push({ text: instruction });

    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
      const qId = q.id;
      const qText = q.label || q.question || q.text || `Question ${idx + 1}`;
      const ans = answers[qId] ?? answers[idx];

      parts.push({ text: `\nQ${idx + 1}: ${qText}` });

      if (typeof ans === 'string' && (ans.startsWith('/api/audio/') || ans.startsWith('http'))) {
        try {
          const audioUrl = ans.startsWith('http') ? ans : `${req.headers['x-forwarded-proto'] || 'http'}://${req.headers.host}${ans}`;
          const audioRes = await fetch(audioUrl);
          if (audioRes.ok) {
            const arrayBuf = await audioRes.arrayBuffer();
            const base64 = Buffer.from(arrayBuf).toString('base64');
            const mime = audioRes.headers.get('content-type') || 'audio/webm';
            parts.push({ inline_data: { mime_type: mime, data: base64 } });
            parts.push({ text: `Please analyze the attached audio for Q${idx + 1}.` });
          } else {
            parts.push({ text: 'Audio response could not be fetched.' });
          }
        } catch (e) {
          console.error('Audio fetch/encode failed:', e);
          parts.push({ text: 'Audio response unavailable due to an error.' });
        }
      } else if (ans) {
        parts.push({ text: `A${idx + 1}: ${String(ans)}` });
      } else {
        parts.push({ text: `A${idx + 1}:` });
      }
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('Gemini API Key is missing in environment variables.');
      return res.status(500).json({ message: 'Gemini API Key is missing.' });
    }

    const body = {
      contents: [
        { role: 'user', parts }
      ]
    };

    const geminiRes = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + apiKey, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!geminiRes.ok) {
      const errorBody = await geminiRes.text();
      console.error('Gemini API response error status:', geminiRes.status);
      console.error('Gemini API error body:', errorBody);
      try {
        const errorJson = JSON.parse(errorBody);
        return res.status(geminiRes.status).json({ message: 'Gemini API returned a structured JSON error', details: errorJson });
      } catch (parseError) {
        return res.status(geminiRes.status).json({ message: 'Gemini API returned a non-JSON error (likely plain text or HTML)', error: errorBody });
      }
    }

    const geminiData = await geminiRes.json();
    const insightText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || 'No insight generated.';

    await createSubmissionInsight({ submission_id: id, insight_text: insightText });
    res.status(200).json({ insight: insightText, cached: false });
  } catch (error) {
    console.error('Insight API error:', error);
    res.status(500).json({ message: 'Failed to generate insight', error: error.message });
  }
} 