// Sprachausgabe fürs Briefing (Google Cloud TTS). Fällt sie aus, liest der Browser selbst vor.
const { route } = require('./_lib/http');

// TODO Sicherheit: Schlüssel in Google Cloud erneuern, als GOOGLE_TTS_KEY in Vercel hinterlegen, Fallback löschen
const KEY = process.env.GOOGLE_TTS_KEY || 'AIzaSyB0q3cr74a8xoG9PZkz4Qjs8KjewbSMNKE';

module.exports = route({
  POST: async (req, res, body) => {
    const text = String(body.text || '').slice(0, 900);
    if (!text) return res.status(400).json({ error: 'Kein Text' });
    const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: { text }, voice: { languageCode: 'de-DE', name: 'de-DE-Wavenet-F' }, audioConfig: { audioEncoding: 'MP3', speakingRate: 0.95 } }),
    });
    const d = await r.json().catch(() => ({}));
    if (!d.audioContent) throw new Error(`Sprachausgabe nicht verfügbar (HTTP ${r.status})`);
    return { audio: d.audioContent };
  },
});
