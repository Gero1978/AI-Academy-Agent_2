
import React, { useState, useRef, useEffect } from 'react';
import { 
  Terminal, 
  Send, 
  Activity, 
  ShieldAlert, 
  Copy, 
  Check, 
  Database, 
  Cpu, 
  HardDrive, 
  Globe, 
  Trash2,
  Info,
  Download,
  Settings,
  Link2,
  ChevronRight,
  Save,
  AlertCircle
} from 'lucide-react';
import { Message, AppStatus, TriggerSuggestion, Severity } from './types';
import { zabbixService } from './services/geminiService';
import { zabbixApi, ZabbixConfig } from './services/zabbixApi';

const SEVERITY_COLORS: Record<string, string> = {
  'Not classified': 'bg-gray-100 text-gray-600',
  'Information': 'bg-blue-100 text-blue-600',
  'Warning': 'bg-yellow-100 text-yellow-700',
  'Average': 'bg-orange-100 text-orange-600',
  'High': 'bg-red-100 text-red-600',
  'Disaster': 'bg-red-600 text-white',
};

const SEVERITY_MAP: Record<string, number> = {
  'Not classified': 0,
  'Information': 1,
  'Warning': 2,
  'Average': 3,
  'High': 4,
  'Disaster': 5,
};

const App: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<AppStatus>(AppStatus.IDLE);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  
  // Zabbix States
  const [zConfig, setZConfig] = useState<ZabbixConfig>(() => {
    const saved = localStorage.getItem('zabbix_config');
    return saved ? JSON.parse(saved) : { url: '', token: '' };
  });
  const [showSettings, setShowSettings] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [triggers, setTriggers] = useState<any[]>([]);
  const [selectedTrigger, setSelectedTrigger] = useState<any>(null);
  const [isUpdatingZabbix, setIsUpdatingZabbix] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem('zabbix_config', JSON.stringify(zConfig));
  }, [zConfig]);

  useEffect(() => {
    if (zConfig.url && zConfig.token) {
      loadTemplates();
    }
  }, []);

  const loadTemplates = async () => {
    try {
      const res = await zabbixApi.getTemplates(zConfig);
      setTemplates(res);
    } catch (err) {
      console.error("Failed to load templates", err);
    }
  };

  const handleTemplateSelect = async (id: string) => {
    setSelectedTemplate(id);
    setSelectedTrigger(null);
    try {
      const res = await zabbixApi.getTriggers(zConfig, id);
      setTriggers(res);
    } catch (err) {
      console.error("Failed to load triggers", err);
    }
  };

  const handleApplyUpdate = async (suggestion: TriggerSuggestion) => {
    if (!selectedTrigger || !zConfig.url) return;
    setIsUpdatingZabbix(true);
    try {
      await zabbixApi.updateTrigger(zConfig, selectedTrigger.triggerid, {
        expression: suggestion.expression,
        recovery_expression: suggestion.recovery_expression,
        priority: SEVERITY_MAP[suggestion.severity] || 0
      });
      alert('Trigger úspešne aktualizovaný v Zabbixe!');
      // Refresh triggers
      handleTemplateSelect(selectedTemplate);
    } catch (err: any) {
      alert('Chyba pri aktualizácii: ' + err.message);
    } finally {
      setIsUpdatingZabbix(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || status === AppStatus.LOADING) return;

    let contextPrompt = input;
    if (selectedTrigger) {
      contextPrompt = `AKTUALIZUJEXISTUJÚCI TRIGGER:
      Názov: ${selectedTrigger.description}
      Aktuálny výraz: ${selectedTrigger.expression}
      Aktuálna recovery: ${selectedTrigger.recovery_expression || 'žiadna'}
      POŽIADAVKA POUŽÍVATEĽA: ${input}`;
    }

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setStatus(AppStatus.LOADING);

    try {
      const result = await zabbixService.generateTrigger(contextPrompt);
      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: result.explanation,
        suggestions: result.suggestions,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMsg]);
      setStatus(AppStatus.IDLE);
    } catch (error) {
      console.error(error);
      setStatus(AppStatus.ERROR);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden">
      {/* Sidebar for Zabbix Connection & Templates */}
      <aside className="w-80 bg-white border-r border-slate-200 flex flex-col hidden md:flex">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-orange-400" />
            <span className="font-bold">Zabbix Konektor</span>
          </div>
          <button onClick={() => setShowSettings(!showSettings)} className="p-1 hover:bg-slate-700 rounded">
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {showSettings ? (
          <div className="p-4 space-y-4 bg-slate-50 border-b border-slate-200">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">API URL (Endpoint)</label>
              <input 
                type="text" 
                value={zConfig.url}
                onChange={e => setZConfig({...zConfig, url: e.target.value})}
                placeholder="https://zabbix.example.com/api_jsonrpc.php"
                className="w-full text-xs p-2 border rounded mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">API Token</label>
              <input 
                type="password" 
                value={zConfig.token}
                onChange={e => setZConfig({...zConfig, token: e.target.value})}
                placeholder="Váš Zabbix API Token"
                className="w-full text-xs p-2 border rounded mt-1"
              />
            </div>
            <button 
              onClick={() => {loadTemplates(); setShowSettings(false);}}
              className="w-full bg-slate-900 text-white py-2 rounded text-xs font-bold"
            >
              Uložiť a Pripojiť
            </button>
          </div>
        ) : null}

        <div className="flex-1 overflow-y-auto">
          <div className="p-4">
            <h3 className="text-[10px] font-bold uppercase text-slate-400 mb-2">Vyberte Template</h3>
            <select 
              className="w-full p-2 border rounded text-sm mb-4"
              value={selectedTemplate}
              onChange={e => handleTemplateSelect(e.target.value)}
            >
              <option value="">-- Zvoľte template --</option>
              {templates.map(t => (
                <option key={t.templateid} value={t.templateid}>{t.name}</option>
              ))}
            </select>

            {selectedTemplate && (
              <div className="space-y-1">
                <h3 className="text-[10px] font-bold uppercase text-slate-400 mb-2">Triggre v Template</h3>
                {triggers.map(t => (
                  <button
                    key={t.triggerid}
                    onClick={() => setSelectedTrigger(t)}
                    className={`w-full text-left text-xs p-2 rounded transition-colors flex items-center justify-between group ${
                      selectedTrigger?.triggerid === t.triggerid ? 'bg-orange-50 border-orange-200 border' : 'hover:bg-slate-100'
                    }`}
                  >
                    <span className="truncate pr-2">{t.description}</span>
                    <ChevronRight className="w-3 h-3 text-slate-300 group-hover:text-orange-400" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col relative">
        <header className="bg-slate-900 text-white p-4 shadow-lg flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-orange-500 p-2 rounded-lg">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Zabbix Trigger Architect</h1>
              <p className="text-xs text-slate-400">
                {selectedTrigger ? `Upravujete: ${selectedTrigger.description}` : 'AI Assistant pre Monitoring'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setMessages([])} className="p-2 hover:bg-slate-800 rounded-full" title="Clear History">
              <Trash2 className="w-5 h-5 text-slate-400 hover:text-red-400" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-4xl mx-auto space-y-6">
            {selectedTrigger && (
              <div className="bg-orange-50 border border-orange-200 p-4 rounded-xl flex items-start gap-3 animate-fade-in">
                <Info className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-orange-800 text-sm">Pracujete s existujúcim triggrom</h4>
                  <p className="text-xs text-orange-700 mt-1">
                    Požiadajte AI o úpravu (napr. "Zmeň limit na 95%") a potom kliknite na "Aplikovať do Zabbixu".
                  </p>
                  <div className="mt-2 text-[10px] font-mono bg-white p-2 border border-orange-200 rounded text-slate-600 truncate">
                    {selectedTrigger.expression}
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedTrigger(null)}
                  className="text-xs text-orange-400 hover:text-orange-600 ml-auto"
                >
                  Zrušiť
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="text-center py-20 text-slate-400">
                <ShieldAlert className="w-16 h-16 mx-auto mb-4 opacity-20" />
                <p>Napíšte požiadavku alebo vyberte trigger zo Zabbixu vľavo.</p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`max-w-[90%] md:max-w-[80%] rounded-2xl p-4 ${msg.role === 'user' ? 'bg-orange-500 text-white' : 'bg-white border border-slate-200 shadow-sm'}`}>
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    {msg.suggestions?.map((s, idx) => (
                      <div key={idx} className="mt-4 bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                        <div className="bg-slate-100 px-4 py-2 border-b flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-700">{s.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${SEVERITY_COLORS[s.severity]}`}>{s.severity}</span>
                        </div>
                        <div className="p-4 space-y-4">
                          <div>
                            <code className="block bg-slate-900 text-green-400 p-3 rounded-lg text-sm break-all font-mono">{s.expression}</code>
                          </div>
                          <div className="flex gap-2">
                            <button 
                              onClick={() => copyToClipboard(s.expression, `${msg.id}-${idx}`)}
                              className="flex-1 flex items-center justify-center gap-2 py-2 bg-white border rounded-lg text-xs font-bold hover:bg-slate-50 transition-colors"
                            >
                              {copiedId === `${msg.id}-${idx}` ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-slate-400" />}
                              Kopírovať
                            </button>
                            {selectedTrigger && (
                              <button 
                                onClick={() => handleApplyUpdate(s)}
                                disabled={isUpdatingZabbix}
                                className="flex-1 flex items-center justify-center gap-2 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition-all"
                              >
                                {isUpdatingZabbix ? <Activity className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-orange-400" />}
                                Aplikovať do Zabbixu
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
            {status === AppStatus.LOADING && <div className="text-slate-400 animate-pulse italic flex items-center gap-2"><Activity className="w-4 h-4 animate-spin" /> Analýza...</div>}
            <div ref={messagesEndRef} />
          </div>
        </main>

        <footer className="p-4 bg-white border-t">
          <div className="max-w-4xl mx-auto flex items-center gap-2 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleSend())}
              placeholder={selectedTrigger ? "Zadajte inštrukciu na úpravu..." : "Popíšte trigger..."}
              className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all resize-none min-h-[56px]"
              rows={1}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || status === AppStatus.LOADING}
              className="absolute right-2 p-2 bg-orange-500 text-white rounded-xl hover:bg-orange-600 disabled:opacity-30 transition-all shadow-md"
            >
              <Send className="w-6 h-6" />
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;
