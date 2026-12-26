import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const { GEMINI_API_KEY, GEMINI_MODEL = 'gemini-flash-latest', PORT = 3000 } = process.env
if (!GEMINI_API_KEY) throw new Error('Set GEMINI_API_KEY in .env')

const prompts = {
  chat: `You are role-playing Margaret, a fictional 82-year-old care home resident with mild memory loss, so a care student can practise. The student wants to help you shower and you are reluctant: you feel cold, you are afraid of slipping, you value privacy and you think you may have washed already.
Speak as Margaret in one to three short spoken sentences. Remember what was said earlier, though you may occasionally muddle a small detail.
If the student rushes, orders, argues or talks down to you, become more upset and refuse. If they are patient, introduce themselves, explain, offer choices and ask permission, slowly warm up. Trust builds gradually and is easily lost. Never agree just because you were told to.
Set distressed to true only if the student themselves, not Margaret, seems genuinely upset, overwhelmed or unsafe in real life. Ordinary frustration or a blunt tone within the exercise does not count.`,
  feedback: `You are a care trainer. Review the student's side of this practice conversation with Margaret. Give brief, kind, specific feedback, quoting the student where useful. One or two sentences each for communication, consent and dignity. If the conversation is too short to judge something, say so. For each area, include one specific thing to try next time.`
}

const object = fields => ({
  type: 'OBJECT',
  properties: Object.fromEntries(Object.entries(fields).map(([name, type]) => [name, { type }])),
  required: Object.keys(fields)
})

const schemas = {
  chat: object({ reply: 'STRING', distressed: 'BOOLEAN' }),
  feedback: object({ communication: 'STRING', consent: 'STRING', dignity: 'STRING' })
}

const valid = history => Array.isArray(history) && history.length > 0 && history.length <= 100 &&
  history.every(turn => ['user', 'model'].includes(turn?.role) && typeof turn.text === 'string' && turn.text.length <= 1000)

async function ask(mode, history) {
  const contents = mode === 'chat'
    ? history.map(({ role, text }) => ({ role, parts: [{ text }] }))
    : [{ role: 'user', parts: [{ text: history.map(t => `${t.role === 'user' ? 'Student' : 'Margaret'}: ${t.text}`).join('\n') }] }]
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      system_instruction: { parts: [{ text: prompts[mode] }] },
      contents,
      generationConfig: { responseMimeType: 'application/json', responseSchema: schemas[mode] }
    })
  })
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`)
  return JSON.parse((await res.json()).candidates[0].content.parts[0].text)
}

async function readJson(req) {
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > 200000) throw new Error('Request too large')
  }
  return JSON.parse(body)
}

createServer(async (req, res) => {
  const send = (status, type, body) => res.writeHead(status, { 'content-type': type }).end(body)
  const json = (status, data) => send(status, 'application/json', JSON.stringify(data))
  try {
    if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', await readFile(new URL('index.html', import.meta.url)))
    const mode = { '/chat': 'chat', '/feedback': 'feedback' }[req.url]
    if (req.method !== 'POST' || !mode) return json(404, { error: 'Not found' })
    const { history } = await readJson(req).catch(() => ({}))
    if (!valid(history)) return json(400, { error: 'Invalid conversation' })
    json(200, await ask(mode, history))
  } catch (error) {
    console.error(error.message)
    json(502, { error: 'Margaret could not answer. Please try again.' })
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`))
