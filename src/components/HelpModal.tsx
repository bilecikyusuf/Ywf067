import { X, Users, Timer, Layers, Bell, Grid3X3, CheckCircle2, ClipboardCheck, Hand, Keyboard } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  if (!open) return null;

  const modes = [
    {
      icon: Users,
      color: 'bg-blue-50 text-blue-700',
      title: 'Halat Çekme (2 Takım)',
      desc: 'Mavi Takım ve Kırmızı Takım (istediğiniz ismi yazabilirsiniz) aynı anda soruları çözer. Her doğru cevap halatı çeker; yanlış cevapta rakip puan ve çekme kazanır.',
    },
    {
      icon: Bell,
      color: 'bg-red-50 text-red-700',
      title: 'Hızlı Bas (2 Takım)',
      desc: 'Ortak soru tahtada belirir. Önce zile basan takım cevap hakkı kazanır; yanlış yaparsa hak diğer takıma geçer.',
    },
    {
      icon: Grid3X3,
      color: 'bg-slate-100 text-slate-800',
      title: 'XOX Matematik (2 Takım)',
      desc: '3×3 tahtadan bir kare seçip soruyu çöz. Doğru cevap X veya O koymanı sağlar; 3’lü yapan kazanır.',
    },
    {
      icon: Timer,
      color: 'bg-amber-50 text-amber-700',
      title: 'Hızlı Çöz (Tek Oyunculu)',
      desc: 'Belirlenen sürede seri yaparak 2x ve 3x çarpanla en yüksek puanı toplamaya çalış.',
    },
    {
      icon: CheckCircle2,
      color: 'bg-emerald-50 text-emerald-700',
      title: 'Doğru / Yanlış',
      desc: 'Eşitliğin doğru mu yanlış mı olduğunu hızlıca işaretle; yanlışlarda anında doğru cevabın açıklamasını gör.',
    },
    {
      icon: Layers,
      color: 'bg-blue-50 text-blue-700',
      title: 'Sayı Eşleştir',
      desc: 'Tahtadaki işlem kartlarını doğru sonuç kartlarıyla eşleştirip tüm çiftleri temizle.',
    },
    {
      icon: ClipboardCheck,
      color: 'bg-indigo-50 text-indigo-700',
      title: 'Kart Doğru / Yanlış',
      desc: '6 karttan birini seç ve içindeki 4 veya 5 ifadeye tek tek Doğru ya da Yanlış vererek kartı tamamla.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-title"
      onClick={onClose}
    >
      <div
        className="animate-pop-in w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 id="help-title" className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Nasıl Oynanır?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Anaokulu, İlkokul (1–4), Ortaokul (5–8) ve Lise (9–12) · Çoklu ünite seçimi destekli
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 text-slate-700">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="flex items-start gap-3.5 rounded-2xl border border-slate-200 p-4">
                <div className={`flex items-center justify-center w-10 h-10 rounded-xl shrink-0 ${m.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900">{m.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{m.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 font-bold text-slate-900 mb-1.5">
              <Hand className="w-4 h-4 text-blue-700" />
              <span>Akıllı Tahta Modu</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Varsayılan olarak açıktır. Büyük dokunma alanları ve çift el desteği sayesinde fare veya klavye olmadan rahatça oynanır.
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="flex items-center gap-2 font-bold text-slate-900 mb-1.5">
              <Keyboard className="w-4 h-4 text-blue-700" />
              <span>Fare ve Klavye Modu</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Bilgisayardan oynamak için Ayarlar menüsünden geçiş yapabilirsiniz. Kısayol tuşları otomatik olarak butonların üzerinde görünür.
            </p>
          </div>
        </div>

        <div className="mt-7 pt-5 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
}
