import { useState, useEffect } from "react";
import { ChevronRight, ArrowRight, Check, Lock, Play, Pause, X } from "lucide-react";
import { Link } from "react-router-dom";
import finFamilyLogo from "@/assets/FinFamily_logo_horizontal.png";
import receiptMockup from "@/assets/receipt_mockup.png";

const WHATSAPP_URL =
  "https://wa.me/5535988625178?text=Olá!%20Gostaria%20de%20agendar%20uma%20demonstração%20do%20FinFamily.";

function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled ? "bg-[#0d1829]/90 backdrop-blur-md shadow-lg shadow-black/20 py-3" : "bg-transparent py-6"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img
            src={finFamilyLogo}
            alt="FinFamily"
            className="h-10 w-auto object-contain"
            style={{ maxWidth: "170px" }}
          />
        </div>
        <nav className="hidden md:flex items-center gap-10 text-sm font-medium tracking-wide">
          <a href="#sistema" className="text-slate-300 hover:text-[#d4af50] transition-colors">
            O Sistema
          </a>
          <a href="#filhos" className="text-slate-300 hover:text-[#d4af50] transition-colors">
            Educação Filhos
          </a>
          <a href="#implantacao" className="text-slate-300 hover:text-[#d4af50] transition-colors">
            Implantação
          </a>
          <Link
            to="/auth"
            className="flex items-center gap-2 border border-[#d4af50]/50 text-[#d4af50] px-6 py-2.5 rounded-full text-sm font-semibold hover:bg-[#d4af50] hover:text-[#0d1829] transition-all duration-300"
          >
            Entrar
          </Link>
        </nav>
        {/* Mobile menu button */}
        <div className="flex items-center gap-3 md:hidden">
          <Link
            to="/auth"
            className="flex items-center gap-2 border border-[#d4af50]/50 text-[#d4af50] px-4 py-2 rounded-full text-sm font-semibold hover:bg-[#d4af50] hover:text-[#0d1829] transition-all duration-300"
          >
            Entrar
          </Link>
        </div>
      </div>
    </header>
  );
}

function HeroSection() {
  return (
    <section className="relative min-h-[100svh] flex items-center pt-24 pb-20 overflow-hidden bg-[#0a1120]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,80,0.15)_0%,rgba(13,24,41,1)_60%)] pointer-events-none"></div>

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] opacity-[0.03] pointer-events-none flex items-center justify-center">
        <img
          src={finFamilyLogo}
          alt=""
          className="w-full h-full object-contain"
          style={{ filter: "grayscale(1) brightness(10)" }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-6 w-full grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-20 items-center relative z-10">
        <div className="max-w-2xl reveal-up">
          <div className="inline-flex items-center gap-2 bg-[#1a2744] text-[#d4af50] px-5 py-2 rounded-full text-xs font-semibold tracking-widest uppercase mb-8 border border-[#d4af50]/30 shadow-[0_0_15px_rgba(212,175,80,0.1)]">
            <span className="w-2 h-2 rounded-full bg-[#d4af50] animate-pulse shadow-[0_0_8px_rgba(212,175,80,0.8)]"></span>
            Exclusivo para famílias de alta renda
          </div>

          <h1
            className="text-5xl sm:text-6xl md:text-7xl font-bold text-white leading-[1.1] mb-8 tracking-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            O Private Office{" "}
            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#d4af50] via-[#e8c96a] to-[#d4af50] italic font-medium mt-2">
              Digital da sua Família.
            </span>
          </h1>

          <div className="h-[1px] w-24 bg-gradient-to-r from-[#d4af50] to-transparent mb-8"></div>

          <p className="text-lg md:text-xl text-slate-300/90 leading-relaxed mb-10 font-light max-w-xl">
            Simplificamos a complexidade financeira. Controle total, transparência e educação para seus filhos através
            de uma conversa no Telegram. Sem planilhas, sem esforço.
          </p>

          <div className="flex flex-col sm:flex-row gap-5">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-shimmer-btn relative overflow-hidden bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0d1829] px-8 py-4 rounded-xl font-bold text-base transition-all hover:scale-105 text-center shadow-[0_0_30px_rgba(212,175,80,0.3)] group flex items-center justify-center gap-2"
            >
              <span className="relative z-10 flex items-center gap-2">
                Agendar Demonstração <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </span>
            </a>
            <a
              href="#sistema"
              className="flex items-center justify-center gap-2 border border-white/15 bg-white/5 text-white px-8 py-4 rounded-xl font-medium text-base hover:bg-white/10 hover:border-white/30 transition-all text-center backdrop-blur-sm"
            >
              <Play className="w-4 h-4" /> Ver como funciona
            </a>
          </div>
        </div>

        {/* Mobile: single centered phone */}
        <div className="lg:hidden flex justify-center mt-10">
          <div className="w-[270px] h-[550px] drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
            <PhoneMockup>
              <TelegramChat
                messages={[
                  { type: "audio", time: "14:23", text: "🎙 Paguei escola, R$ 3.000", align: "right" },
                  { type: "ai", time: "14:23", align: "left" },
                ]}
              />
            </PhoneMockup>
          </div>
        </div>

        {/* 3 Phones Fan Layout */}
        <div className="relative hidden lg:block h-[700px] w-full mt-10 lg:mt-0 perspective-1000">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[400px] bg-[#d4af50]/20 blur-[100px] rounded-full"></div>

          <div className="absolute top-20 left-0 w-[280px] h-[580px] -rotate-12 -translate-x-10 scale-90 opacity-60 hover:opacity-100 hover:scale-95 transition-all duration-500 z-10 drop-shadow-2xl">
            <PhoneMockup>
              <TelegramChat
                messages={[{ type: "audio", time: "14:23", text: "🎙 Paguei escola, R$ 3.000", align: "right" }]}
              />
            </PhoneMockup>
          </div>

          <div className="absolute top-20 right-0 w-[280px] h-[580px] rotate-12 translate-x-10 scale-90 opacity-60 hover:opacity-100 hover:scale-95 transition-all duration-500 z-10 drop-shadow-2xl">
            <PhoneMockup>
              <TelegramChat
                messages={[
                  { type: "photo", time: "14:45", text: "foto_recibo.jpg", align: "right" },
                  { type: "ocr", time: "14:45", align: "left" },
                ]}
              />
            </PhoneMockup>
          </div>

          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[310px] h-[640px] z-30 drop-shadow-[0_20px_50px_rgba(0,0,0,0.5)] transform hover:-translate-y-4 transition-transform duration-500">
            <PhoneMockup>
              <TelegramChat
                messages={[
                  { type: "audio", time: "14:23", text: "🎙 Paguei escola, R$ 3.000", align: "right" },
                  { type: "ai", time: "14:23", align: "left" },
                ]}
              />
            </PhoneMockup>
          </div>
        </div>
      </div>
    </section>
  );
}

function PhoneMockup({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full h-full bg-black rounded-[45px] p-2.5 shadow-2xl border border-white/10 relative overflow-hidden ring-1 ring-white/5 box-content bg-gradient-to-b from-[#333] to-[#111]">
      <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[100px] h-[30px] bg-black rounded-full z-50 flex items-center justify-end px-3">
        <div className="w-2 h-2 rounded-full bg-[#141414] shadow-inner ring-1 ring-white/10"></div>
      </div>
      <div className="w-full h-full bg-[#1c1c1e] rounded-[35px] overflow-hidden relative">
        <div className="h-12 w-full flex items-center justify-between px-6 pt-2 text-white/90 text-xs font-medium z-40 relative">
          <span>9:41</span>
          <div className="flex items-center gap-1.5">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
            </svg>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z" />
            </svg>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M15.6 3H8.4C5.4 3 3 5.4 3 8.4v7.2C3 18.6 5.4 21 8.4 21h7.2c3 0 5.4-2.4 5.4-5.4V8.4C21 5.4 18.6 3 15.6 3zm.4 12.6c0 1.9-1.5 3.4-3.4 3.4H8.4C6.5 19 5 17.5 5 15.6V8.4C5 6.5 6.5 5 8.4 5h7.2C17.5 5 19 6.5 19 8.4v7.2z" />
              <path d="M16 11h-3V8h-2v3H8v2h3v3h2v-3h3z" />
            </svg>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function TelegramChat({ messages }: { messages: any[] }) {
  return (
    <div className="flex flex-col h-full bg-[#1c1c1e] text-white absolute inset-0 pt-12 pb-6">
      <div className="bg-[#2c2c2e]/80 backdrop-blur-xl px-4 py-2 flex items-center justify-between border-b border-white/5 shrink-0 z-30">
        <div className="flex items-center gap-3">
          <svg className="w-5 h-5 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <div className="relative">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#d4af50] to-[#b8962e] flex items-center justify-center font-bold text-[#0d1829] text-sm shadow-md">
              FF
            </div>
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[#2c2c2e] rounded-full"></div>
          </div>
          <div>
            <p className="text-white text-sm font-semibold tracking-wide">FinFamily AI</p>
            <p className="text-slate-400 text-[10px]">online</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-4 bg-[#1c1c1e] relative telegram-chat-area">
        <div className="absolute inset-0 opacity-5 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none mix-blend-overlay"></div>

        {messages.map((msg: any, i: number) => (
          <div key={i} className={`flex ${msg.align === "right" ? "justify-end" : "justify-start"} relative z-10`}>
            {msg.type === "audio" && (
              <div className="bg-[#3b82f6] text-white rounded-[20px] rounded-tr-[4px] px-3 py-2 max-w-[85%] shadow-sm">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 text-white fill-white" />
                  </div>
                  <div className="flex-1">
                    <div className="h-1.5 bg-white/30 rounded-full mb-1.5 w-32 flex items-center">
                      <div className="h-1.5 bg-white rounded-full w-1/3"></div>
                      <div className="w-2.5 h-2.5 bg-white rounded-full -ml-1 shadow"></div>
                    </div>
                    <p className="text-[11px] text-white/90 font-medium">{msg.text}</p>
                  </div>
                </div>
                <div className="flex justify-end mt-0.5 gap-1 items-center">
                  <span className="text-[9px] text-blue-200">{msg.time}</span>
                  <svg className="w-3 h-3 text-blue-200" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                  </svg>
                </div>
              </div>
            )}

            {msg.type === "ai" && (
              <div className="bg-[#2c2c2e] border border-white/5 text-white rounded-[20px] rounded-tl-[4px] px-4 py-3 max-w-[90%] shadow-lg">
                <p className="text-[13px] font-semibold text-[#d4af50] mb-2 flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Transação Salva!
                </p>
                <div className="space-y-1.5 text-[12px] text-slate-300">
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">💵</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Valor:</strong> R$ 3.000
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">🏷</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Desc:</strong> Mensalidade Escolar
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">📂</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Categ:</strong> Educação
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">🏦</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Conta:</strong> Bradesco
                    </span>
                  </div>
                </div>
                <div className="flex justify-end mt-2">
                  <span className="text-[9px] text-slate-500">{msg.time}</span>
                </div>
              </div>
            )}

            {msg.type === "photo" && (
              <div className="bg-[#3b82f6] text-white rounded-[20px] rounded-tr-[4px] p-1 max-w-[70%] shadow-sm">
                <div className="bg-black/20 rounded-[16px] aspect-[3/4] w-24 relative overflow-hidden flex items-center justify-center">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent z-10"></div>
                  <svg className="w-8 h-8 text-white/50 z-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <div className="absolute bottom-2 left-2 z-20 text-[10px] bg-black/40 px-2 py-0.5 rounded backdrop-blur-sm">
                    foto_recibo.jpg
                  </div>
                </div>
                <div className="flex justify-end mt-1 px-2 pb-1 gap-1 items-center">
                  <span className="text-[9px] text-blue-200">{msg.time}</span>
                  <svg className="w-3 h-3 text-blue-200" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                  </svg>
                </div>
              </div>
            )}

            {msg.type === "ocr" && (
              <div className="bg-[#2c2c2e] border border-white/5 text-white rounded-[20px] rounded-tl-[4px] px-4 py-3 max-w-[90%] shadow-lg">
                <p className="text-[13px] font-semibold text-[#d4af50] mb-2 flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Transação Salva!
                </p>
                <div className="space-y-1.5 text-[12px] text-slate-300">
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">💵</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Valor:</strong> R$ 45
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">🏷</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Desc:</strong> Pastel de Queijo e Beirute
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">📂</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Categ:</strong> Alimentação
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">🏦</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Conta:</strong> Itaú
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 text-center">📅</span>{" "}
                    <span>
                      <strong className="text-white font-medium">Data:</strong> 2025-12-29
                    </span>
                  </div>
                </div>
                <div className="flex justify-end mt-2">
                  <span className="text-[9px] text-slate-500">{msg.time}</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-3 py-3 bg-[#1c1c1e] shrink-0 border-t border-white/5 flex items-center gap-2 relative z-30">
        <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
          />
        </svg>
        <div className="flex-1 bg-[#2c2c2e] rounded-full h-9 flex items-center px-4">
          <span className="text-slate-500 text-[13px]">Mensagem...</span>
        </div>
        <div className="w-9 h-9 rounded-full bg-[#3b82f6] flex items-center justify-center shrink-0 shadow-md">
          <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function SectionDivider() {
  return (
    <div className="w-full flex justify-center py-4 bg-[#0a1120]">
      <div className="w-px h-16 bg-gradient-to-b from-transparent via-[#d4af50]/50 to-transparent"></div>
    </div>
  );
}

function ProblemSection() {
  const problems = [
    {
      icon: "🕳️",
      title: "A 'Caixa Preta' Financeira",
      desc: "Você construiu patrimônio, mas o dinheiro 'evapora'. Não há clareza do fluxo de caixa e gestão do dia a dia.",
    },
    {
      icon: "💬",
      title: "Atrito Conjugal",
      desc: "Discussões sobre gastos que poderiam ser evitadas com visibilidade compartilhada e elegante entre o casal.",
    },
    {
      icon: "😩",
      title: "Fadiga de Decisão",
      desc: "Apps tradicionais exigem disciplina militar que você não tem tempo ou paciência para ter.",
    },
    {
      icon: "😰",
      title: "O Desafio do Legado",
      desc: "Seus filhos acham que o cartão de crédito é infinito? Quem os educa financeiramente na prática?",
    },
  ];

  return (
    <section className="py-28 bg-[#0a1120] relative" id="sistema">
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <div className="text-center mb-20 reveal-up">
          <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-[0.2em] mb-4">O Diagnóstico</p>
          <h2
            className="text-4xl md:text-5xl font-bold text-white mb-6"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Ganhar bem não é o problema.
            <br />
            <span className="italic text-slate-400 font-light">A fricção sim.</span>
          </h2>
          <div className="h-[1px] w-16 mx-auto bg-[#d4af50]/50 mb-6"></div>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg font-light">
            Se você se identifica com algum desses cenários, o FinFamily foi desenhado com exclusividade para a sua
            família.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {problems.map((p, i) => (
            <div
              key={p.title}
              className="group flex gap-6 bg-[#131d33]/50 backdrop-blur-md border border-white/5 rounded-3xl p-8 hover:border-[#d4af50]/30 hover:bg-[#131d33] transition-all duration-500 reveal-up shadow-2xl"
              style={{ transitionDelay: `${i * 100}ms` }}
            >
              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl flex-shrink-0 group-hover:scale-110 transition-transform duration-500 shadow-inner">
                {p.icon}
              </div>
              <div>
                <h3
                  className="font-semibold text-white text-xl mb-3 tracking-wide"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {p.title}
                </h3>
                <p className="text-slate-400 leading-relaxed font-light text-sm md:text-base">{p.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function MechanismSection() {
  return (
    <section className="py-28 bg-[#0d1829] relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-[#d4af50]/[0.08] rounded-full blur-[140px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="text-center mb-20 reveal-up">
          <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-[0.2em] mb-4">O Mecanismo Único</p>
          <h2
            className="text-4xl md:text-5xl font-bold text-white mb-6"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Sua Família Fala. <br />
            <span className="text-[#d4af50] italic font-medium">Nossa IA Organiza.</span> Você Vive.
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg font-light">
            Nossa IA avançada entende linguagem natural e organiza tudo em um banco de dados seguro, sem que você
            precise digitar nada complexo.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-6 max-w-4xl mx-auto">
          <div className="flex flex-col items-center gap-5 reveal-up">
            <div className="w-[230px] h-[470px] drop-shadow-2xl hover:-translate-y-2 transition-transform duration-500">
              <PhoneMockup>
                <TelegramChat
                  messages={[{ type: "audio", time: "14:23", text: "🎙 Paguei escola, R$ 3.000", align: "right" }]}
                />
              </PhoneMockup>
            </div>
            <div className="inline-flex items-center gap-2 bg-[#1a2744] border border-[#d4af50]/30 rounded-full px-4 py-2">
              <span className="w-6 h-6 rounded-full bg-[#d4af50] text-[#0d1829] text-xs font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <span className="text-sm text-slate-300 font-medium">Áudio no Telegram</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5 reveal-up" style={{ transitionDelay: "100ms" }}>
            <div className="w-[230px] h-[470px] drop-shadow-2xl hover:-translate-y-2 transition-transform duration-500">
              <PhoneMockup>
                <TelegramChat
                  messages={[
                    { type: "photo", time: "14:45", text: "foto_recibo.jpg", align: "right" },
                    { type: "ocr", time: "14:45", align: "left" },
                  ]}
                />
              </PhoneMockup>
            </div>
            <div className="inline-flex items-center gap-2 bg-[#1a2744] border border-[#d4af50]/30 rounded-full px-4 py-2">
              <span className="w-6 h-6 rounded-full bg-[#d4af50] text-[#0d1829] text-xs font-bold flex items-center justify-center shrink-0">
                2
              </span>
              <span className="text-sm text-slate-300 font-medium">Foto do recibo (OCR)</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-5 reveal-up" style={{ transitionDelay: "200ms" }}>
            <div className="w-[230px] h-[470px] drop-shadow-[0_20px_60px_rgba(212,175,80,0.15)] hover:-translate-y-2 transition-transform duration-500 ring-1 ring-[#d4af50]/20 rounded-[45px]">
              <PhoneMockup>
                <TelegramChat
                  messages={[
                    { type: "audio", time: "14:23", text: "🎙 Paguei escola, R$ 3.000", align: "right" },
                    { type: "ai", time: "14:23", align: "left" },
                  ]}
                />
              </PhoneMockup>
            </div>
            <div className="inline-flex items-center gap-2 bg-[#d4af50] rounded-full px-4 py-2 shadow-lg shadow-[#d4af50]/20">
              <span className="w-6 h-6 rounded-full bg-[#0d1829] text-[#d4af50] text-xs font-bold flex items-center justify-center shrink-0">
                3
              </span>
              <span className="text-sm text-[#0d1829] font-bold">IA confirma na hora ✓</span>
            </div>
          </div>
        </div>

        <p className="text-center text-slate-500 text-sm mt-12 font-light max-w-xl mx-auto">
          Tudo acontece em segundos — sem apps extras, sem login, sem formulários. Só o Telegram que sua família já usa.
        </p>
      </div>
    </section>
  );
}

function CommandCenterSection() {
  const features = [
    {
      icon: "👥",
      title: "Divisão Transparente por Familiar",
      desc: "Saiba exatamente como o fluxo de caixa se comporta. O painel categoriza e divide os gastos e receitas por cada membro da casa.",
    },
    {
      icon: "🔒",
      title: "Autonomia Controlada para os Filhos",
      desc: "Seus filhos podem ter acesso próprio ao painel — visualizam apenas o saldo da própria mesada e os gastos deles.",
    },
    {
      icon: "🎯",
      title: "Metas e Potes de Sonhos Individuais",
      desc: "Crie objetivos financeiros separados por membro da família. Acompanhe a meta da viagem do casal enquanto seu filho acompanha a própria poupança.",
    },
    {
      icon: "🔄",
      title: "Sincronização em Tempo Real",
      desc: "Tudo lançado no Telegram reflete instantaneamente no painel. Edite valores, altere categorias e ajuste transações a qualquer momento.",
    },
    {
      icon: "🌍",
      title: "Acesso Universal nas Nuvens",
      desc: "Suas finanças não ficam presas a um único aparelho. Acesse a Governança Familiar pelo computador, tablet ou celular.",
    },
  ];

  return (
    <section className="py-28 bg-[#0a1120] relative overflow-hidden border-t border-white/5" id="dashboard">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#d4af50]/5 rounded-full blur-[140px] pointer-events-none"></div>

      <div className="max-w-7xl mx-auto px-6 relative z-10">
        <div className="text-center mb-16 reveal-up">
          <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-[0.2em] mb-4">O Centro de Comando</p>
          <h2
            className="text-4xl md:text-5xl font-bold text-white mb-6 leading-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            A Simplicidade do Telegram <br />
            <span className="italic font-medium text-transparent bg-clip-text bg-gradient-to-r from-[#d4af50] to-[#e8c96a]">
              Encontra a Robustez de um Family Office.
            </span>
          </h2>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg font-light">
            Tudo o que você relata no chat se transforma em inteligência de dados.
          </p>
        </div>

        {/* Dashboard mockup */}
        <div className="reveal-up mb-16">
          <div className="relative max-w-4xl mx-auto">
            <div className="absolute -inset-1 bg-gradient-to-r from-[#d4af50]/20 via-transparent to-[#d4af50]/10 rounded-[2rem] blur-xl"></div>
            <div className="relative bg-[#0d1829] border border-white/10 rounded-[1.5rem] overflow-hidden shadow-2xl">
              <div className="flex items-center gap-2 px-5 py-3.5 bg-[#131d33] border-b border-white/5">
                <div className="w-3 h-3 rounded-full bg-[#ff5f57]"></div>
                <div className="w-3 h-3 rounded-full bg-[#febc2e]"></div>
                <div className="w-3 h-3 rounded-full bg-[#28c840]"></div>
                <div className="ml-4 flex-1 bg-[#1a2744] rounded-md h-6 max-w-xs flex items-center px-3 gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#d4af50]/50"></div>
                  <div className="text-[10px] text-slate-500 font-mono">https://finfamily.lezz.pro/dashboard</div>
                </div>
              </div>

              <div className="p-6 md:p-8">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <p className="text-[#d4af50] text-xs uppercase tracking-widest font-semibold mb-1">Família Silva</p>
                    <h3 className="text-white text-xl font-medium" style={{ fontFamily: "'Playfair Display', serif" }}>
                      Visão Geral — Dezembro 2025
                    </h3>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 bg-[#1a2744] border border-[#d4af50]/20 rounded-xl px-4 py-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></div>
                    <span className="text-xs text-slate-300 font-medium">Sincronizado agora</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  {[
                    { label: "Saldo Geral", value: "R$ 18.420", color: "text-[#d4af50]", change: "+2,3%" },
                    { label: "Gastos (mês)", value: "R$ 9.580", color: "text-white", change: "-5,1%" },
                    { label: "Metas ativas", value: "3 de 5", color: "text-green-400", change: "" },
                    { label: "Membros", value: "4 perfis", color: "text-blue-400", change: "" },
                  ].map((s) => (
                    <div key={s.label} className="bg-[#131d33] rounded-xl p-4 border border-white/5">
                      <p className="text-slate-500 text-[10px] uppercase tracking-widest mb-1">{s.label}</p>
                      <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                      {s.change && (
                        <p
                          className={`text-[10px] mt-1 ${s.change.startsWith("+") ? "text-green-400" : "text-red-400"}`}
                        >
                          {s.change}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { name: "Carlos (Pai)", spent: "R$ 4.120", pct: 72, color: "bg-[#d4af50]", initials: "C" },
                    { name: "Ana (Mãe)", spent: "R$ 3.210", pct: 55, color: "bg-blue-500", initials: "A" },
                    { name: "Lucas (15a)", spent: "R$ 1.800", pct: 90, color: "bg-purple-500", initials: "L" },
                    { name: "Sofia (12a)", spent: "R$ 450", pct: 45, color: "bg-green-500", initials: "S" },
                  ].map((m) => (
                    <div key={m.name} className="bg-[#131d33]/60 rounded-xl p-3.5 border border-white/5">
                      <div className="flex items-center gap-2 mb-3">
                        <div
                          className={`w-7 h-7 rounded-full ${m.color} flex items-center justify-center text-[#0d1829] text-xs font-bold`}
                        >
                          {m.initials}
                        </div>
                        <p className="text-white text-xs font-medium truncate">{m.name}</p>
                      </div>
                      <p className="text-slate-300 text-sm font-semibold mb-1.5">{m.spent}</p>
                      <div className="w-full bg-white/5 rounded-full h-1.5">
                        <div
                          className={`${m.color} h-1.5 rounded-full transition-all`}
                          style={{ width: `${m.pct}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <div
              key={f.title}
              className={`bg-[#0d1829] border border-white/5 rounded-2xl p-6 hover:border-[#d4af50]/30 hover:bg-[#131d33] transition-all duration-400 reveal-up ${i === 4 ? "md:col-span-2 lg:col-span-1" : ""}`}
              style={{ transitionDelay: `${i * 80}ms` }}
            >
              <span className="text-2xl mb-3 block">{f.icon}</span>
              <h3
                className="text-white font-semibold mb-2 text-base"
                style={{ fontFamily: "'Playfair Display', serif" }}
              >
                {f.title}
              </h3>
              <p className="text-slate-500 text-sm font-light leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function LegacySection() {
  return (
    <section className="py-28 bg-[#0a1120] relative border-t border-white/5" id="filhos">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-16 lg:gap-24 items-center">
        <div className="relative reveal-up order-2 lg:order-1">
          <div className="absolute -inset-1 bg-gradient-to-r from-[#d4af50]/30 to-[#1a2744] rounded-[2.5rem] blur-xl opacity-50"></div>

          <div className="relative bg-[#131d33]/90 backdrop-blur-xl border border-white/10 rounded-[2rem] p-8 shadow-2xl">
            <div className="flex gap-2 mb-8">
              <div className="w-3 h-3 rounded-full bg-white/10"></div>
              <div className="w-3 h-3 rounded-full bg-white/10"></div>
              <div className="w-3 h-3 rounded-full bg-white/10"></div>
            </div>

            <div className="mb-8 flex justify-between items-end border-b border-white/5 pb-6">
              <div>
                <p className="text-[#d4af50] text-xs uppercase tracking-widest font-semibold mb-2">Dashboard Kids</p>
                <h3 className="text-white font-medium text-2xl" style={{ fontFamily: "'Playfair Display', serif" }}>
                  Perfil: Lucas (15 anos)
                </h3>
              </div>
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold border-2 border-[#131d33] shadow-lg">
                L
              </div>
            </div>

            <div className="mb-6 flex gap-4">
              <div className="bg-white/5 rounded-2xl p-5 border border-white/5 flex-1">
                <p className="text-slate-400 text-xs mb-1">Mesada Mensal</p>
                <p className="text-white text-xl font-medium">R$ 500,00</p>
              </div>
              <div className="bg-[#d4af50]/10 rounded-2xl p-5 border border-[#d4af50]/20 flex-1 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-16 h-16 bg-[#d4af50]/20 rounded-full blur-xl"></div>
                <p className="text-[#d4af50] text-xs mb-1 font-medium">Disponível</p>
                <p className="text-white text-xl font-medium">R$ 220,00</p>
              </div>
            </div>

            <h4 className="text-white/80 text-sm font-medium mb-4 flex items-center gap-2">
              <span className="text-lg">🎯</span> Potes de Sonhos
            </h4>

            <div className="space-y-4">
              {[
                { name: "PlayStation 5", current: 2500, goal: 5000, color: "from-blue-500 to-cyan-400", pct: 50 },
                { name: "Intercâmbio", current: 800, goal: 3000, color: "from-purple-500 to-pink-500", pct: 26 },
              ].map((pot) => (
                <div
                  key={pot.name}
                  className="bg-white/5 rounded-2xl p-5 border border-white/5 hover:bg-white/10 transition-colors"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-white font-medium text-sm">{pot.name}</span>
                    <span className="text-white text-xs font-bold bg-white/10 px-2.5 py-1 rounded-full">
                      {pot.pct}%
                    </span>
                  </div>
                  <div className="bg-[#0a1120] rounded-full h-2.5 mb-3 overflow-hidden border border-white/5">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${pot.color} relative`}
                      style={{ width: `${pot.pct}%` }}
                    >
                      <div className="absolute top-0 right-0 bottom-0 w-8 bg-white/20 blur-sm -skew-x-12 animate-pulse"></div>
                    </div>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-400 font-light">
                    <span>Salvo: R$ {pot.current.toLocaleString("pt-BR")}</span>
                    <span>Meta: R$ {pot.goal.toLocaleString("pt-BR")}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="absolute -bottom-6 -right-6 bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0d1829] rounded-2xl p-4 shadow-2xl flex items-center gap-3 animate-float border border-[#e8c96a]/50">
              <div className="bg-white/20 w-8 h-8 rounded-full flex items-center justify-center">🏆</div>
              <div>
                <p className="text-xs font-bold">Meta Atingida!</p>
                <p className="text-[10px] opacity-80 font-medium">Novo fone comprado.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="reveal-up order-1 lg:order-2">
          <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-[0.2em] mb-4">O Legado</p>
          <h2
            className="text-4xl md:text-5xl font-bold text-white mb-8"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Muito além do Controle: <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#d4af50] to-[#e8c96a] italic font-medium">
              Governança e Educação.
            </span>
          </h2>

          <div className="h-[1px] w-16 bg-[#d4af50]/50 mb-8"></div>

          <p className="text-slate-400 text-lg leading-relaxed mb-10 font-light">
            Não entregamos apenas software, entregamos uma metodologia. O FinFamily transforma o smartphone em uma
            ferramenta pedagógica financeira silenciosa.
          </p>

          <div className="space-y-6">
            {[
              { title: "Potes de Sonhos", text: "Metas visuais de poupança que ensinam o valor do tempo." },
              {
                title: "Dashboards Individuais",
                text: "Cada membro da família tem sua visão apropriada e gamificada.",
              },
              { title: "Fricção Positiva", text: "Antes de comprar, eles consultam a IA para ver se há saldo." },
            ].map((item) => (
              <div key={item.title} className="flex items-start gap-4">
                <div className="mt-1 w-6 h-6 rounded-full bg-[#d4af50]/10 border border-[#d4af50]/30 flex items-center justify-center shrink-0">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#d4af50]"></div>
                </div>
                <div>
                  <h4 className="text-white font-medium mb-1 tracking-wide">{item.title}</h4>
                  <p className="text-slate-500 font-light text-sm leading-relaxed">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function ImplantacaoSection() {
  const items = [
    {
      title: "Sessão de Onboarding (Consultoria)",
      desc: "Um consultor especialista desenha a arquitetura financeira e a estrutura de governança da sua casa do zero.",
    },
    {
      title: "Setup Completo: Filhos e Casal",
      desc: "Criação de perfis, hierarquia de acesso, carteiras digitais e treinamento da IA com os apelidos da sua família.",
    },
    {
      title: "Garantia de Adaptação",
      desc: "Acompanhamento premium (concierge) por 30 dias para garantir o sucesso da adoção.",
    },
  ];

  return (
    <section className="py-28 bg-[#0d1829] border-t border-white/5 relative" id="implantacao">
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <div className="text-center mb-20 reveal-up">
          <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-[0.2em] mb-4">Serviço Premium</p>
          <h2
            className="text-4xl md:text-5xl font-bold text-white mb-6"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            O que está incluso na <br />
            <span className="italic font-medium text-transparent bg-clip-text bg-gradient-to-r from-[#d4af50] to-[#e8c96a]">
              Implantação FinFamily?
            </span>
          </h2>
          <div className="h-[1px] w-16 mx-auto bg-[#d4af50]/50 mb-6"></div>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg font-light">
            Isso não é um software SaaS faça-você-mesmo. É um serviço consultivo de luxo, entregue chave na mão.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-16">
          {items.map((item, i) => (
            <div
              key={item.title}
              className="bg-[#152138] border border-white/5 rounded-3xl p-8 hover:bg-[#1a2744] hover:border-[#d4af50]/30 transition-all duration-500 relative overflow-hidden group reveal-up shadow-xl"
              style={{ transitionDelay: `${i * 150}ms` }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-[#d4af50]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-bl-full"></div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-[#d4af50] to-[#b8962e] text-[#0d1829] rounded-xl flex items-center justify-center font-bold shadow-lg">
                  <Check className="w-5 h-5" />
                </div>
                <span className="text-[#d4af50] text-[10px] uppercase tracking-widest font-bold">INCLUSO</span>
              </div>
              <h3 className="text-white text-xl mb-4 font-medium" style={{ fontFamily: "'Playfair Display', serif" }}>
                {item.title}
              </h3>
              <p className="text-slate-400 font-light text-sm leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="relative bg-gradient-to-br from-[#131d33] to-[#0a1120] rounded-[2.5rem] p-10 md:p-16 text-center border border-[#d4af50]/20 overflow-hidden shadow-2xl reveal-up">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(212,175,80,0.1)_0%,transparent_70%)]"></div>
          <div className="relative z-10">
            <p className="text-[#d4af50] font-semibold text-xs uppercase tracking-widest mb-4">
              Venda Consultiva • Atendimento Personalizado
            </p>
            <h3
              className="text-white text-3xl md:text-4xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              Pronto para elevar o patamar?
            </h3>
            <p className="text-slate-300 font-light mb-10 max-w-xl mx-auto text-lg">
              Agende uma sessão de diagnóstico gratuita e descubra o impacto de uma verdadeira governança financeira.
            </p>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="gold-shimmer-btn inline-flex items-center gap-3 bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0d1829] px-10 py-5 rounded-xl font-bold text-lg transition-transform hover:scale-105 shadow-[0_0_40px_rgba(212,175,80,0.2)]"
            >
              Agendar Reunião via WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function SecuritySection() {
  return (
    <section className="py-24 bg-[#0a1120] border-t border-white/5">
      <div className="max-w-5xl mx-auto px-6 text-center">
        <div className="w-16 h-16 bg-[#131d33] border border-white/10 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
          <Lock className="w-6 h-6 text-slate-400" />
        </div>
        <h2 className="text-3xl font-bold text-white mb-6" style={{ fontFamily: "'Playfair Display', serif" }}>
          Privacidade e Discrição Absoluta
        </h2>
        <p className="text-slate-400 text-lg mb-12 max-w-2xl mx-auto font-light">
          A tranquilidade da sua família não tem preço. Nossa arquitetura foi construída com os mais altos padrões de
          segurança.
        </p>
        <div className="grid md:grid-cols-3 gap-8 text-left">
          {[
            {
              icon: "🏦",
              title: "Zero Senhas Bancárias",
              desc: "Nunca pedimos credenciais. Operamos apenas com os dados que você informa.",
            },
            {
              icon: "🔐",
              title: "Silos Isolados",
              desc: "Banco de dados 100% segregado por família. Zero risco de vazamento cruzado.",
            },
            {
              icon: "🛡️",
              title: "Criptografia Militar",
              desc: "Seus dados sensíveis são criptografados em repouso e em trânsito (AES-256).",
            },
          ].map((item) => (
            <div key={item.title} className="bg-[#131d33]/50 rounded-2xl p-6 border border-white/5">
              <span className="text-2xl mb-4 block opacity-80">{item.icon}</span>
              <h3 className="text-white font-medium mb-2 tracking-wide">{item.title}</h3>
              <p className="text-slate-500 text-sm font-light leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="py-32 bg-[#0d1829] relative overflow-hidden border-t border-white/5">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[#d4af50]/5 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="max-w-4xl mx-auto px-6 text-center relative z-10 reveal-up">
        <div className="inline-flex items-center gap-2 bg-[#1a2744] text-[#d4af50] px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-widest mb-10 border border-[#d4af50]/30">
          <span className="w-1.5 h-1.5 rounded-full bg-[#d4af50] animate-pulse"></span>
          Vagas de Implantação Limitadas
        </div>

        <h2
          className="text-4xl md:text-6xl font-bold text-white mb-8 leading-tight tracking-tight"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          Sua família merece{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#d4af50] to-[#e8c96a] italic font-medium">
            paz.
          </span>
          <br />
          Seu tempo vale mais.
        </h2>

        <p className="text-slate-400 text-lg md:text-xl mb-12 max-w-2xl mx-auto font-light">
          A governança financeira elegante, desenhada para quem não pode perder tempo com planilhas.
        </p>

        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="gold-shimmer-btn inline-flex items-center justify-center gap-3 bg-gradient-to-r from-[#d4af50] to-[#b8962e] text-[#0d1829] px-12 py-5 rounded-xl font-bold text-lg hover:scale-105 transition-transform shadow-[0_0_50px_rgba(212,175,80,0.25)]"
        >
          Solicitar Demonstração Gratuita <ChevronRight className="w-5 h-5" />
        </a>
        <p className="text-slate-500 text-sm mt-8 font-light tracking-wide">Atendimento Exclusivo • Resposta em 24h</p>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-[#05080f] py-12 border-t border-[#d4af50]/10">
      <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <img
            src={finFamilyLogo}
            alt="FinFamily"
            className="h-8 w-auto object-contain opacity-70 hover:opacity-100 transition-opacity"
            style={{ maxWidth: "130px" }}
          />
        </div>
        <p className="text-slate-600 text-sm font-light">
          © {new Date().getFullYear()} FinFamily. Governança Financeira Privada.
        </p>
        <div className="flex gap-8 text-sm text-slate-600 font-light">
          <a href="#" className="hover:text-slate-300 transition-colors">
            Privacidade
          </a>
          <a href="#" className="hover:text-slate-300 transition-colors">
            Termos de Uso
          </a>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#d4af50]/80 hover:text-[#d4af50] transition-colors"
          >
            Contato
          </a>
        </div>
      </div>
    </footer>
  );
}

export default function Landing() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
          }
        });
      },
      { threshold: 0.1 },
    );

    document.querySelectorAll(".reveal-up").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="font-sans antialiased text-slate-200 bg-[#0a1120] selection:bg-[#d4af50]/30 selection:text-white overflow-x-hidden">
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&display=swap');
        .reveal-up {
          opacity: 0;
          transform: translateY(30px);
          transition: all 0.8s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .reveal-up.revealed {
          opacity: 1;
          transform: translateY(0);
        }
        .gold-shimmer-btn { position: relative; overflow: hidden; }
        .gold-shimmer-btn::after {
          content: '';
          position: absolute;
          top: 0;
          left: -100%;
          width: 50%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent);
          transform: skewX(-20deg);
          animation: shimmer 3s infinite;
        }
        @keyframes shimmer {
          0% { left: -100%; }
          20% { left: 200%; }
          100% { left: 200%; }
        }
        .animate-float {
          animation: float 6s ease-in-out infinite;
        }
        @keyframes float {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        .perspective-1000 {
          perspective: 1000px;
        }
        .telegram-chat-area::-webkit-scrollbar { display: none; }
        .telegram-chat-area { -ms-overflow-style: none; scrollbar-width: none; }
      `,
        }}
      />
      <Header />
      <HeroSection />
      <ProblemSection />
      <SectionDivider />
      <MechanismSection />
      <SectionDivider />
      <CommandCenterSection />
      <SectionDivider />
      <LegacySection />
      <SectionDivider />
      <ImplantacaoSection />
      <SecuritySection />
      <FinalCTA />
      <Footer />
    </div>
  );
}
