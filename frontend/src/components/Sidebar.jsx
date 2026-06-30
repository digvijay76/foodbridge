import React from 'react';
import { motion } from 'framer-motion';
import { HeartHandshake, LogOut } from 'lucide-react';

const Sidebar = ({ navItems, activeTab, setActiveTab, handleLogout }) => {
  return (
    <aside className="w-72 bg-[#4A0E0E] text-[#FFF9E5] hidden lg:flex flex-col shadow-2xl shrink-0 z-20">
      <div className="p-8">
        <motion.h2 
          initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
          className="text-2xl font-serif border-b border-[#EBC06D]/20 pb-6 flex items-center gap-3 italic tracking-tight"
        >
          <HeartHandshake className="text-[#EBC06D]" size={28} /> FoodShare
        </motion.h2>
      </div>
      
      <nav className="flex-1 px-6 space-y-2">
        {navItems.map((item, index) => (
          <button 
            key={index}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all shadow-inner ${
              activeTab === item.id 
                ? 'bg-[#FFF9E5]/10 text-[#EBC06D]' 
                : 'text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5'
            } ${item.isSpacer ? 'mt-8' : ''}`}
          >
            <item.icon size={20} /> 
            <span className="font-semibold tracking-wide text-sm">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="p-8 border-t border-[#FFF9E5]/5">
        <button onClick={handleLogout} className="flex items-center gap-3 text-[#FFF9E5]/40 hover:text-red-400 transition-colors w-full group">
          <LogOut size={20} className="group-hover:-translate-x-1 transition-transform" /> 
          <span className="font-bold text-sm">Sign Out</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;