/**
 * Serverless Function para Vercel (colocar em: api/login.js)
 * Valida múltiplos utilizadores configurados nas Environment Variables da Vercel
 * sem expor usernames ou senhas no código frontend.
 *
 * Como configurar na Vercel (Settings -> Environment Variables):
 * - APP_USERS: "cesar:senha123,joao:senha456,cliente1:pass789"
 * - (Opcional) ADMIN_USER e ADMIN_PASS como utilizador adicional/principal
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Método não permitido. Use POST.' });
  }

  const { username, password } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (!cleanUser || !cleanPass) {
    return res.status(400).json({ error: 'Preenche o username e a senha.' });
  }

  // Constrói o mapa de utilizadores autorizados a partir das variáveis de ambiente da Vercel
  const usersMap = new Map();

  // 1. Lista multi-utilizador: APP_USERS="user1:pass1,user2:pass2"
  const rawList = process.env.APP_USERS || '';
  rawList
    .split(/[\n,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .forEach((entry) => {
      const sepIndex = entry.indexOf(':');
      if (sepIndex > 0) {
        const u = entry.slice(0, sepIndex).trim().toLowerCase();
        const p = entry.slice(sepIndex + 1).trim();
        if (u && p) usersMap.set(u, p);
      }
    });

  // 2. Suporte complementar para ADMIN_USER / ADMIN_PASS
  if (process.env.ADMIN_USER && process.env.ADMIN_PASS) {
    usersMap.set(
      String(process.env.ADMIN_USER).trim().toLowerCase(),
      String(process.env.ADMIN_PASS)
    );
  }

  if (usersMap.size === 0) {
    return res.status(500).json({
      error: 'Nenhum utilizador configurado na Vercel (define APP_USERS nas Environment Variables).'
    });
  }

  const expectedPass = usersMap.get(cleanUser);
  if (!expectedPass || expectedPass !== cleanPass) {
    return res.status(401).json({ error: 'Username ou senha incorretos.' });
  }

  return res.status(200).json({
    ok: true,
    user: String(username).trim()
  });
}