import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import Logo from '../components/Logo';
import { 
  LayoutDashboard, 
  Layers, 
  Users, 
  BookOpen, 
  HelpCircle, 
  LogOut, 
  Menu, 
  X, 
  Terminal, 
  ArrowLeft,
  ChevronRight,
  Database,
  Trophy,
  Power,
  Flame,
  AlertTriangle
} from 'lucide-react';

const AdminLayout = () => {
  const { user, profile, logout } = useAuth();
  const { isEventClosed, setIsEventClosed, isLeaderboardVisible, setIsLeaderboardVisible } = useEvent();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/auth');
  };

  const adminNavItems = [
    { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
    { name: '21-Day Challenges', path: '/admin/challenges', icon: Terminal },
    { name: 'Quizzes & MCQs', path: '/admin/quizzes', icon: HelpCircle },
    { name: '🏆 Leaderboard', path: '/admin/leaderboard', icon: Trophy },
    { name: 'Students & Roles', path: '/admin/students', icon: Users },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-[#f7f6fd] text-indigo-950 flex-col lg:flex-row font-sans selection:bg-rose-500 selection:text-indigo-950">
      
      {/* Mobile Top Header */}
      <header className="lg:hidden bg-white/90 border-b border-purple-100 px-4 py-3 flex items-center justify-between z-40 shrink-0">
        <div className="flex items-center space-x-2.5">
          <Logo
            className="h-12 w-auto shrink-0"
            fallbackClassName="rounded-lg border border-purple-200 bg-purple-50 text-indigo-950"
            textClassName="text-xs"
          />
          <span className="text-sm font-black text-indigo-950 tracking-tight">Admin Console</span>
        </div>

        <div className="flex items-center space-x-2">
          {/* Mobile Kill Switch quick badge */}
          <button
            onClick={() => setIsEventClosed(!isEventClosed)}
            title="Toggle 21-Day Program Kill Switch"
            className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center space-x-1 border transition-all ${
              isEventClosed
                ? 'bg-rose-500/20 text-rose-600 border-rose-500/40 shadow-sm shadow-rose-500/30 animate-pulse'
                : 'bg-emerald-500/20 text-emerald-600 border-emerald-500/40'
            }`}
          >
            <Power className="w-3 h-3" />
            <span>{isEventClosed ? 'Closed' : 'Live'}</span>
          </button>

          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg bg-purple-50/80 text-slate-600 hover:text-indigo-950"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Left Sidebar Navigation (Fixed height, independent scroll if needed) */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-white/90 lg:bg-white/90 border-r border-purple-100 backdrop-blur-xl p-5 flex flex-col justify-between transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        lg:static lg:w-64 xl:w-72 lg:h-full shrink-0 flex-shrink-0
      `}>
        <div className="space-y-6 overflow-y-auto flex-1 pr-1">
          
          {/* Sidebar Top Brand Header */}
          <div className="flex items-center justify-between pb-4 border-b border-purple-100">
            <div className="flex items-center space-x-3">
              <Logo
                className="h-12 w-auto shrink-0"
                fallbackClassName="rounded-lg border border-purple-200 bg-purple-50 text-indigo-950"
                textClassName="text-xs"
              />
              <div>
                <h1 className="text-sm font-extrabold text-indigo-950 tracking-tight">
                  Admin Console
                </h1>
                <span className="text-[10px] font-bold text-rose-400 uppercase tracking-widest block -mt-0.5">
                  MBU ACM SQL Hub
                </span>
              </div>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 rounded text-slate-500 hover:text-indigo-950"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Items List */}
          <nav className="space-y-1.5">
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-rose-600 to-indigo-600 text-indigo-950 shadow-md shadow-rose-600/25'
                        : 'text-slate-500 hover:text-indigo-950 hover:bg-purple-50/80'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Leaderboard Visibility Toggle */}
          <div className="pt-2">
            <button
              onClick={() => setIsLeaderboardVisible(!isLeaderboardVisible)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all ${
                isLeaderboardVisible
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <span className="flex items-center space-x-2">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>Leaderboard</span>
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] uppercase tracking-wider bg-white/80 border border-current/20">
                {isLeaderboardVisible ? 'Visible' : 'Hidden'}
              </span>
            </button>
          </div>
        </div>

        {/* Sidebar Footer: Admin Profile & Logout */}
        <div className="pt-4 border-t border-purple-100 space-y-3 shrink-0">
          <div className="flex items-center space-x-3 px-2 py-2 rounded-xl bg-[#f7f6fd] border border-purple-100">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center text-indigo-950 font-black text-xs shadow-md shrink-0">
              {(profile?.name || profile?.full_name || 'Admin').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-1.5">
                <p className="text-xs font-bold text-indigo-950 truncate">
                  {profile?.name || profile?.full_name || 'Admin'}
                </p>
                <span className="px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-600 border border-rose-500/40 rounded shrink-0">
                  ADMIN
                </span>
              </div>
              <p className="text-[10px] text-slate-500 truncate mt-0.5">{user?.email}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center space-x-2 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace Panel (Independently scrolling) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        
        {/* Admin Top Header Banner */}
        <header className="hidden lg:flex items-center justify-between bg-white/90 border-b border-purple-100 px-8 py-3.5 backdrop-blur-md shrink-0">
          <div className="flex items-center space-x-2 text-xs text-slate-500">
            <span className="text-rose-400 font-bold uppercase tracking-wider">MBU ACM SQL Hub</span>
            <span>/</span>
            <span className="text-slate-600 font-medium">Administrator Portal</span>
          </div>

          <div className="flex items-center space-x-4">
            {/* Global Manual Kill Switch for 21-Day Event */}
            <div className={`flex items-center space-x-3 px-3 py-1.5 rounded-xl border transition-all ${
              isEventClosed 
                ? 'bg-rose-50 border-rose-500/50 shadow-lg shadow-rose-950/50' 
                : 'bg-[#f7f6fd] border-purple-100'
            }`}>
              <div className="flex items-center space-x-2">
                <span className={`w-2 h-2 rounded-full ${
                  isEventClosed ? 'bg-rose-500 animate-ping' : 'bg-emerald-400 animate-pulse'
                }`} />
                <span className="text-xs font-bold text-slate-600">
                  21-Day Program:
                </span>
                <span className={`text-xs font-extrabold uppercase tracking-wider ${
                  isEventClosed ? 'text-rose-400' : 'text-emerald-400'
                }`}>
                  {isEventClosed ? 'CLOSED (KILLED)' : 'ACTIVE (LIVE)'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsEventClosed(!isEventClosed)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isEventClosed ? 'bg-rose-600' : 'bg-slate-700 hover:bg-slate-600'
                }`}
                title={isEventClosed ? 'Click to Re-open 21-Day Program' : 'Click to Kill/Close 21-Day Program (Instant frontend lock)'}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    isEventClosed ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Supabase Connected</span>
            </span>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto relative">
          <Outlet />
        </main>
      </div>

    </div>
  );
};

export default AdminLayout;
