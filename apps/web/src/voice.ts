// Voz do narrador pela Web Speech API (quando houver suporte). O texto é sempre a fonte; sem voz, só texto.
export const voiceSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export function speak(text: string) {
  if (!voiceSupported()) return false;
  window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = "pt-BR";
  const v = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith("pt")); if (v) u.voice = v; u.rate = 0.97;
  window.speechSynthesis.speak(u); return true;
}
export const stopSpeaking = () => voiceSupported() && window.speechSynthesis.cancel();
