
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  ClipboardList, 
  PlusCircle, 
  BarChart3, 
  Settings, 
  Clock, 
  LayoutDashboard,
  Wifi,
  RefreshCw,
  BellRing,
  Smartphone,
  Share2,
  Search,
  History,
  BookOpen
} from 'lucide-react';
import { Ticket, Urgency, TicketStatus, Engineer, AppView, Contact } from './types';
import { DEFAULT_CONTACTS, DEFAULT_ENGINEERS } from './constants';
import RequestForm from './components/RequestForm';
import TicketList from './components/TicketList';
import ReportSection from './components/ReportSection';
import EngineerManagement from './components/EngineerManagement';
import ContactManagement from './components/ContactManagement';
import ShareModal from './components/ShareModal';
import TrackingView from './components/TrackingView';

const STORAGE_KEY_TICKETS = 'it_support_tickets_v2';
const STORAGE_KEY_ENGINEERS = 'it_support_engineers_v2';
const STORAGE_KEY_CONTACTS = 'it_support_contacts_v2';

const ApiService = {
  fetchTickets: async (): Promise<Ticket[]> => {
    const data = localStorage.getItem(STORAGE_KEY_TICKETS);
    return data ? JSON.parse(data) : [];
  },
  saveTicket: async (ticket: Ticket): Promise<void> => {
    const existing = await ApiService.fetchTickets();
    const updated = [...existing, ticket];
    localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
  },
  updateTicket: async (updatedTicket: Ticket): Promise<void> => {
    const existing = await ApiService.fetchTickets();
    const updated = existing.map(t => t.id === updatedTicket.id ? updatedTicket : t);
    localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
  }
};

const App: React.FC = () => {
  const [view, setView] = useState<AppView>('pending');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  
  const [engineers, setEngineers] = useState<Engineer[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ENGINEERS);
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error('Failed to parse engineers', e);
      }
    }
    return DEFAULT_ENGINEERS;
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CONTACTS);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) { console.error(e); }
    return DEFAULT_CONTACTS;
  });

  // Simple persistence effect
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_CONTACTS, JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_ENGINEERS, JSON.stringify(engineers));
  }, [engineers]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date>(new Date());
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  
  const previousTicketsCount = useRef<number>(0);

  const syncTickets = useCallback(async (showLoading = false) => {
    if (showLoading) setIsSyncing(true);
    try {
      const remoteTickets = await ApiService.fetchTickets();
      if (remoteTickets.length > previousTicketsCount.current && previousTicketsCount.current !== 0) {
        const newTickets = remoteTickets.slice(previousTicketsCount.current);
        const hasHighUrgency = newTickets.some(t => t.urgency === Urgency.HIGH);
        if (Notification.permission === 'granted') {
          new Notification(hasHighUrgency ? '⚠️ 緊急叫修提醒' : '新技術支援需求', {
            body: `${newTickets[0].name} 提交了新需求: ${newTickets[0].requirement.substring(0, 20)}...`,
          });
        }
      }
      setTickets(remoteTickets);
      previousTicketsCount.current = remoteTickets.length;
      setLastSync(new Date());
    } finally {
      if (showLoading) setTimeout(() => setIsSyncing(false), 500);
    }
  }, []);

  useEffect(() => {
    if ('Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission();
    }
    
    syncTickets(true);

    const pollInterval = setInterval(() => syncTickets(), 10000);
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY_TICKETS) syncTickets();
      if (e.key === STORAGE_KEY_CONTACTS) {
        const saved = localStorage.getItem(STORAGE_KEY_CONTACTS);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) setContacts(parsed);
          } catch (e) { console.error(e); }
        }
      }
      if (e.key === STORAGE_KEY_ENGINEERS) {
        const saved = localStorage.getItem(STORAGE_KEY_ENGINEERS);
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) setEngineers(parsed);
          } catch (e) { console.error(e); }
        }
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [syncTickets]);

  const addTicket = async (ticket: Ticket) => {
    await ApiService.saveTicket(ticket);
    await syncTickets(true);
    setView('pending');
  };

  const updateTicket = async (updatedTicket: Ticket) => {
    await ApiService.updateTicket(updatedTicket);
    await syncTickets(true);
  };

  const deleteTicket = (id: string) => {
    if (window.confirm('確定要刪除此工單嗎？')) {
      const updated = tickets.filter(t => t.id !== id);
      localStorage.setItem(STORAGE_KEY_TICKETS, JSON.stringify(updated));
      syncTickets(true);
    }
  };

  const pendingCount = tickets.filter(t => t.status !== TicketStatus.COMPLETED).length;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <nav className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 shadow-xl z-20">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <LayoutDashboard className="w-6 h-6 text-blue-400" />
            技術支援中心
          </h1>
          <div className="flex items-center gap-2 mt-2">
             <span className="flex h-2 w-2 rounded-full bg-green-500"></span>
             <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">雲端同步模式</p>
          </div>
        </div>
        
        <div className="py-4 px-3 flex flex-col gap-1">
          <button 
            onClick={() => setView('pending')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'pending' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <ClipboardList className="w-5 h-5" />
            <span className="font-medium">工單處理</span>
            {pendingCount > 0 && (
              <span className="ml-auto bg-red-500 text-[10px] font-bold px-2 py-0.5 rounded-full animate-bounce">
                {pendingCount}
              </span>
            )}
          </button>
          
          <button 
            onClick={() => setView('request')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'request' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <PlusCircle className="w-5 h-5" />
            <span className="font-medium">新增需求</span>
          </button>

          <button 
            onClick={() => setView('tracking')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'tracking' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <History className="w-5 h-5" />
            <span className="font-medium">進度與歷史</span>
          </button>
          
          <button 
            onClick={() => setView('reports')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'reports' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <BarChart3 className="w-5 h-5" />
            <span className="font-medium">統計報表</span>
          </button>
          
          <div className="my-4 border-t border-slate-800 mx-4"></div>

          <button 
            onClick={() => setView('settings')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'settings' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <Settings className="w-5 h-5" />
            <span className="font-medium">人員設定</span>
          </button>

          <button 
            onClick={() => setView('contacts')}
            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${view === 'contacts' ? 'bg-blue-600 shadow-lg shadow-blue-900/50 text-white' : 'hover:bg-slate-800 text-slate-400'}`}
          >
            <BookOpen className="w-5 h-5" />
            <span className="font-medium">通訊錄管理</span>
          </button>
        </div>

        <div className="mt-auto p-4 bg-slate-950/50 space-y-3">
          <button 
            onClick={() => setIsShareModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-slate-800 hover:bg-blue-600 text-xs font-bold rounded-lg transition-colors border border-slate-700"
          >
            <Smartphone className="w-4 h-4" />
            手機同步掃描
          </button>
          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span>更新: {lastSync.toLocaleTimeString()}</span>
            <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-auto flex flex-col">
        <header className="bg-white border-b border-gray-200 px-8 py-4 flex justify-between items-center sticky top-0 z-10 shadow-sm">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-bold text-slate-800">
              {view === 'pending' && '待處理工單清單'}
              {view === 'request' && '填寫支援需求'}
              {view === 'reports' && '績效統計報表'}
              {view === 'settings' && '後台人員管理'}
              {view === 'tracking' && '進度查詢與歷史紀錄'}
              {view === 'contacts' && '單位通訊錄管理'}
            </h2>
            {isSyncing && (
              <span className="flex items-center gap-1 text-xs text-blue-500 font-medium animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin" />
                正在同步...
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-4">
             <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-100">
               <Wifi className="w-3 h-3" />
               ONLINE
             </div>
             <button 
               onClick={() => setIsShareModalOpen(true)}
               className="flex items-center gap-2 text-sm text-slate-600 hover:text-blue-600 transition-colors"
             >
               <Share2 className="w-4 h-4" />
               <span className="hidden lg:inline">分享網址</span>
             </button>
             <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-xs font-bold shadow-md">
               IT
             </div>
          </div>
        </header>

        <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
          {view === 'request' && (
            <RequestForm onSubmit={addTicket} contacts={contacts} />
          )}
          
          {view === 'pending' && (
            <TicketList 
              tickets={tickets} 
              onUpdate={updateTicket} 
              onDelete={deleteTicket}
              engineers={engineers}
            />
          )}

          {view === 'tracking' && (
            <TrackingView 
              tickets={tickets} 
              onUpdate={updateTicket}
              engineers={engineers}
            />
          )}
          
          {view === 'reports' && (
            <ReportSection tickets={tickets} />
          )}

          {view === 'settings' && (
            <EngineerManagement engineers={engineers} setEngineers={setEngineers} />
          )}

          {view === 'contacts' && (
            <ContactManagement contacts={contacts} setContacts={setContacts} />
          )}
        </div>
      </main>

      {isShareModalOpen && (
        <ShareModal onClose={() => setIsShareModalOpen(false)} />
      )}
    </div>
  );
};

export default App;
