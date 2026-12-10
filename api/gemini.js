/**
 * Serverless Function para Vercel (colocar em: api/gemini.js)
 * Encaminha os pedidos do frontend (/api/gemini) para a Google Gemini API
 * mantendo a variável de ambiente GEMINI_API_KEY protegida no servidor.
 */
export default async function handler(req, res) {
  // Permitir apenas pedidos POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY não está configurada nas Environment Variables da Vercel.'
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(req.body)
      }
    );

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (error) {
    return res.status(500).json({
      error: 'Falha ao comunicar com a Google Gemini API.',
      details: error?.message || 'Erro desconhecido'
    });
  }
}