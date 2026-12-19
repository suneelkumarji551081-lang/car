import { X } from 'lucide-react';

interface BlueprintModalProps {
  open: boolean;
  onClose: () => void;
}

export function BlueprintModal({ open, onClose }: BlueprintModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blueprint-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[85dvh] overflow-y-auto rounded-2xl bg-[#1f2623] text-[#f3f4f0] border border-white/10 shadow-2xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <h2 id="blueprint-title" className="font-display text-2xl font-bold tracking-tight text-white">
              GDevelop सीन और हाई-स्कोर गाइड
            </h2>
            <p className="text-xs text-[#b5bdb7] mt-1">
              StartScene, GameOverScene और Storage सेव लॉजिक
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#b5bdb7] hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 pt-5 text-sm leading-relaxed text-[#d7ddd8]">
          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-[#f59e0b]">
              01. StartScene (मेन मेन्यू बटन)
            </h3>
            <p>
              ऑब्जेक्ट जोड़ें: <span className="text-white font-medium">PlayButton</span> (Sprite/Text) और{' '}
              <span className="text-white font-medium">BestScoreText</span>।
            </p>
            <div className="rounded-lg bg-black/30 px-4 py-3 text-xs space-y-1.5 font-mono text-[#e5ebe6]">
              <p>At the beginning of the scene:</p>
              <p className="pl-3 text-[#fde68a]">• Read "HighScore" from storage "SaveGame" → GlobalVariable(BestScore)</p>
              <p className="pl-3 text-[#fde68a]">• Set BestScoreText = "Best: " + ToString(GlobalVariable(BestScore))</p>
              <p className="pt-1.5">Touch / Mouse released on PlayButton:</p>
              <p className="pl-3 text-[#6ee7b7]">• Change scene to "GameScene"</p>
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-lg font-bold text-[#f59e0b]">
              02. GameOverScene (हाई-स्कोर अपडेट और रीस्टार्ट)
            </h3>
            <p>
              ऑब्जेक्ट जोड़ें: <span className="text-white font-medium">FinalScoreText</span>,{' '}
              <span className="text-white font-medium">BestScoreText</span>,{' '}
              <span className="text-white font-medium">RetryButton</span> और{' '}
              <span className="text-white font-medium">MenuButton</span>।
            </p>
            <div className="rounded-lg bg-black/30 px-4 py-3 text-xs space-y-1.5 font-mono text-[#e5ebe6]">
              <p>At the beginning of the scene:</p>
              <p className="pl-3">• If GlobalVariable(FinalScore) &gt; GlobalVariable(BestScore):</p>
              <p className="pl-6 text-[#fde68a]">→ Set GlobalVariable(BestScore) = GlobalVariable(FinalScore)</p>
              <p className="pl-6 text-[#fde68a]">→ Write GlobalVariable(BestScore) in "HighScore" of storage "SaveGame"</p>
              <p className="pl-3">• Update FinalScoreText और BestScoreText</p>
              <p className="pt-1.5">Click/Tap on RetryButton:</p>
              <p className="pl-3 text-[#6ee7b7]">• Change scene to "GameScene"</p>
              <p className="pt-1">Click/Tap on MenuButton:</p>
              <p className="pl-3 text-[#6ee7b7]">• Change scene to "StartScene"</p>
            </div>
          </section>

          <section className="space-y-1.5 pt-2 border-t border-white/10">
            <h3 className="font-display text-lg font-bold text-[#f59e0b]">
              03. इस वेब गेम के की-कंट्रोल्स
            </h3>
            <p className="text-xs text-[#b5bdb7]">
              लैपटॉप: Arrow Left / Right या A / D से लेन बदलें, Space या Enter से शुरू/रीस्टार्ट करें, P या Esc से पॉज़, M से साउंड म्यूट करें।
              मोबाइल: स्क्रीन के बाएं/दाएं हिस्से पर टैप करें या स्वाइप करें।
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#181e1c] hover:bg-[#fbbf24] transition-colors whitespace-nowrap shrink-0"
          >
            वापस गेम पर जाएं
          </button>
        </div>
      </div>
    </div>
  );
}
