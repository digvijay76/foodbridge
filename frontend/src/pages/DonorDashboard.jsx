import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
// Sockets & Maps
import { io } from 'socket.io-client';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine'; 

import { 
  LayoutDashboard, HeartHandshake, LogOut, PlusCircle, 
  Activity, Loader2, RefreshCw, Trash2, Search, Truck, 
  Package, CheckCircle, MapPin, History, FileText, Settings, Award, Leaf, Clock
} from 'lucide-react';
import { submitDonation, getDonations, deleteDonation, triggerMatching } from '../services/api'; 
import { getStatusUI } from '../utils/statusMapper';
import MapPicker from '../components/MapPicker';

// --- LEAFLET ASSET FIX ---
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Custom Truck Icon for live moving volunteers
const truckIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/1048/1048314.png',
  iconSize: [35, 35],
  iconAnchor: [17, 17]
});

// ==========================================
// ROUTING ENGINE FOR THE DONOR (CLEAN VIEW)
// ==========================================
const RoutingMachine = ({ start, end }) => {
  const map = useMap();

  useEffect(() => {
    if (!start || !end) return;

    const routingControl = L.Routing.control({
      waypoints: [
        L.latLng(start[0], start[1]),
        L.latLng(end[0], end[1])
      ],
      lineOptions: {
        styles: [{ color: '#4A0E0E', weight: 4, opacity: 0.8 }]
      },
      addWaypoints: false,
      draggableWaypoints: false,
      fitSelectedRoutes: true,
      show: false, // Hides the instruction panel UI
      createMarker: () => null, // We use our own custom markers
      itineraryClassName: 'hidden', // Tailwind class to hide the itinerary container
    }).addTo(map);

    // Manual cleanup of the routing itinerary container for a clean UI
    const container = document.querySelector('.leaflet-routing-container');
    if (container) container.style.display = 'none';

    return () => map.removeControl(routingControl);
  }, [map, start, end]);

  return null;
};

// ==========================================
// DONOR LIVE TRACKING MAP COMPONENT
// ==========================================
const LiveMissionMap = ({ donation }) => {
  const [truckPos, setTruckPos] = useState(null);
  const [missionPhase, setMissionPhase] = useState(donation.status); 
  const socketRef = useRef(null);

  const pickupLocation = [parseFloat(donation.pickup_lat), parseFloat(donation.pickup_lon)];
  
  const deliveryLocation = donation.delivery_lat 
    ? [parseFloat(donation.delivery_lat), parseFloat(donation.delivery_lon)]
    : pickupLocation; 

  const isEnRouteToNgo = missionPhase === 'PICKED_UP';
  const currentDestination = isEnRouteToNgo ? deliveryLocation : pickupLocation;
  const mapCenter = isEnRouteToNgo ? deliveryLocation : pickupLocation;

  useEffect(() => { setMissionPhase(donation.status); }, [donation.status]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const socket = io('http://localhost:5000', { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log(`📡 Connected! Requesting bootstrap for Mission #${donation.id}`);
      socket.emit('join-mission', donation.id);
    });

    socket.on('mission_truck_moved', (data) => {
      setTruckPos([data.lat, data.lon]);
    });

    socket.on('mission_status_update', (newStatus) => {
      setMissionPhase(newStatus);
    });

    return () => {
      socket.off('connect');
      socket.off('mission_truck_moved');
      socket.off('mission_status_update');
      socket.disconnect();
    };
  }, [donation.id]);

  const TruckTracker = ({ pos }) => {
    const map = useMap();
    useEffect(() => {
      if (pos) map.setView(pos, 14, { animate: true });
    }, [pos, map]);
    return null;
  };

  return (
    <div className="h-48 w-full rounded-xl overflow-hidden border border-[#EBC06D]/30 mt-4 shadow-inner relative z-0">
      <MapContainer center={mapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
        
        <Marker position={currentDestination}>
          <Popup>{isEnRouteToNgo ? `Target: ${donation.ngo_name}` : "Your Pickup Location"}</Popup>
        </Marker>

        {truckPos && (
          <>
            <RoutingMachine start={truckPos} end={currentDestination} />
            <Marker position={truckPos} icon={truckIcon}>
              <Popup>
                {isEnRouteToNgo ? "Food is on the way to the NGO!" : "Volunteer is heading to you!"}
              </Popup>
            </Marker>
            <TruckTracker pos={truckPos} />
          </>
        )}
      </MapContainer>
      
      {!truckPos && (
        <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-[10px] font-bold text-gray-500 shadow-sm z-[1000] flex items-center gap-2">
          <Loader2 size={12} className="animate-spin" /> Waiting for GPS signal...
        </div>
      )}
    </div>
  );
};

// ==========================================
// STATUS STEPPER COMPONENT
// ==========================================
const StatusStepper = ({ currentStatus }) => {
  const steps = [
    { id: 'CREATED', icon: <PlusCircle size={14}/> },
    { id: 'MATCHED', icon: <HeartHandshake size={14}/> },
    { id: 'ASSIGNED', icon: <Truck size={14}/> },
    { id: 'PICKED_UP', icon: <Package size={14}/> },
    { id: 'DELIVERED', icon: <CheckCircle size={14}/> }
  ];
  const currentIdx = steps.findIndex(s => s.id === currentStatus);

  return (
    <div className="flex items-center justify-between w-full px-4 mt-6 mb-8">
      {steps.map((step, idx) => (
        <React.Fragment key={step.id}>
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: idx * 0.1 }}
            className={`relative flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-500 shadow-sm z-10 ${
            idx <= currentIdx ? 'bg-[#4A0E0E] border-[#4A0E0E] text-[#EBC06D]' : 'bg-white border-gray-200 text-gray-300'
          }`}>
            {idx < currentIdx ? <CheckCircle size={18} /> : step.icon}
            
            <span className="absolute -bottom-6 text-[10px] font-bold uppercase tracking-wider text-gray-400 opacity-0 hover:opacity-100 transition-opacity whitespace-nowrap">
              {step.id.replace('_', ' ')}
            </span>
          </motion.div>
          {idx < steps.length - 1 && (
            <div className="flex-1 h-1 mx-2 relative overflow-hidden bg-gray-100 rounded-full">
              <motion.div 
                initial={{ width: "0%" }}
                animate={{ width: idx < currentIdx ? "100%" : "0%" }}
                transition={{ duration: 0.8, ease: "easeInOut" }}
                className="absolute top-0 left-0 h-full bg-[#4A0E0E]" 
              />
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

const DonorDashboard = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    food_type: 'RAW_INGREDIENTS', 
    food_category: 'RAW_INGREDIENTS',
    quantity: '',
    expiry_time: '',
    instructions: '' 
  });

  const [isLoading, setIsLoading] = useState(false); 
  const [isFetching, setIsFetching] = useState(true); 
  const [donations, setDonations] = useState([]);
  const [isMatching, setIsMatching] = useState(null);
  
  // 🟢 TAB STATE
  const [activeTab, setActiveTab] = useState('MISSIONS');

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [selectedCoords, setSelectedCoords] = useState({ 
    lat: user.latitude || 19.0760, 
    lon: user.longitude || 72.8777 
  });

  // 🟢 SPLIT DATA FOR TABS
  const activeDonations = donations.filter(d => d.status !== 'DELIVERED');
  const historyDonations = donations.filter(d => d.status === 'DELIVERED');

  const categories = [
    { id: 'RAW_INGREDIENTS', label: 'Raw', icon: '🥦' },
    { id: 'COOKED_FOOD', label: 'Cooked', icon: '🥘' },
    { id: 'PACKAGED_FOOD', label: 'Packaged', icon: '📦' },
    { id: 'BEVERAGES', label: 'Drinks', icon: '🥤' },
    { id: 'OTHER', label: 'Other', icon: '✨' }
  ];

  const fetchLiveDonations = async () => {
    setIsFetching(true);
    try {
      const data = await getDonations();
      const uniqueDonations = Array.from(new Map((data.donations || []).map(item => [item.id, item])).values());
      setDonations(uniqueDonations);
    } catch (error) {
      console.error("Fetch error:", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchLiveDonations();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    const payload = {
      ...formData,
      pickup_lat: selectedCoords.lat, 
      pickup_lon: selectedCoords.lon 
    };

    try {
      await submitDonation(payload);
      setFormData({ 
        food_type: 'RAW_INGREDIENTS', food_category: 'RAW_INGREDIENTS', 
        quantity: '', expiry_time: '', instructions: '' 
      });
      fetchLiveDonations();
    } catch (error) {
      alert("Failed to post donation.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleMatch = async (id) => {
    setIsMatching(id);
    try {
      await triggerMatching(id);
      fetchLiveDonations(); 
    } catch (error) {
      alert(error.message || "No matching NGO found yet.");
    } finally {
      setIsMatching(null);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Remove this donation mission?")) {
      try {
        await deleteDonation(id);
        fetchLiveDonations();
      } catch (error) {
        alert("Delete failed.");
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } }
  };

  return (
    <div className="flex min-h-screen bg-[#FFF9E5] text-gray-800 font-sans selection:bg-[#EBC06D] selection:text-[#4A0E0E]">
      
      {/* SIDEBAR */}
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
          {/* Active Missions Button */}
          <button 
            onClick={() => setActiveTab('MISSIONS')}
            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all shadow-inner ${
              activeTab === 'MISSIONS' ? 'bg-[#FFF9E5]/10 text-[#EBC06D]' : 'text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5'
            }`}
          >
            <LayoutDashboard size={20} /> <span className="font-semibold tracking-wide text-sm">Impact Hub</span>
          </button>
          
          {/* Donation History Button */}
          <button 
            onClick={() => setActiveTab('HISTORY')}
            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all shadow-inner ${
              activeTab === 'HISTORY' ? 'bg-[#FFF9E5]/10 text-[#EBC06D]' : 'text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5'
            }`}
          >
            <History size={20} /> <span className="font-semibold tracking-wide text-sm">Donation History</span>
          </button>
          
          <button className="w-full flex items-center gap-4 p-4 rounded-xl text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5 transition-all">
            <Award size={20} /> <span className="font-semibold tracking-wide text-sm">Badges & Leaderboard</span>
          </button>
          <button className="w-full flex items-center gap-4 p-4 rounded-xl text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5 transition-all">
            <FileText size={20} /> <span className="font-semibold tracking-wide text-sm">Tax Certificates</span>
          </button>
          <button className="w-full flex items-center gap-4 p-4 rounded-xl text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5 transition-all mt-8">
            <Settings size={20} /> <span className="font-semibold tracking-wide text-sm">Settings</span>
          </button>
        </nav>

        <div className="p-8 border-t border-[#FFF9E5]/5">
          <button onClick={handleLogout} className="flex items-center gap-3 text-[#FFF9E5]/40 hover:text-red-400 transition-colors w-full group">
            <LogOut size={20} className="group-hover:-translate-x-1 transition-transform" /> 
            <span className="font-bold text-sm">Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 lg:p-10 overflow-y-auto">
        <header className="mb-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <span className="text-[#EBC06D] font-bold tracking-[0.2em] text-xs uppercase block mb-2">Member Dashboard</span>
            <h1 className="text-4xl font-serif text-[#4A0E0E]">
              {activeTab === 'MISSIONS' ? 'Rescue Center' : 'Donation History'}
            </h1>
          </motion.div>

          <div className="flex flex-wrap gap-4">
             <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-gray-100 min-w-[160px] flex items-center gap-4">
                <div className="p-3 bg-green-50 rounded-full text-green-600"><Leaf size={24}/></div>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">CO2 Reduced</p>
                  <div className="text-2xl font-serif text-[#4A0E0E]">142 <span className="text-xs font-sans text-gray-500 font-medium">kg</span></div>
                </div>
             </div>
             <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-gray-100 min-w-[160px]">
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Total Impact</p>
                <div className="text-2xl font-serif text-[#4A0E0E]">{historyDonations.length * 12} <span className="text-xs font-sans text-gray-500 font-medium">servings</span></div>
             </div>
             <div className="bg-[#EBC06D] px-6 py-4 rounded-2xl shadow-md min-w-[160px]">
                <p className="text-[10px] font-bold text-[#4A0E0E]/60 uppercase tracking-wider mb-0.5">Active Now</p>
                <div className="text-2xl font-serif text-[#4A0E0E]">{activeDonations.length} <span className="text-xs font-sans text-[#4A0E0E]/80 font-medium">missions</span></div>
             </div>
          </div>
        </header>

        {/* ===================================== */}
        {/* VIEW 1: ACTIVE MISSIONS TAB           */}
        {/* ===================================== */}
        {activeTab === 'MISSIONS' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            <section className="xl:col-span-4">
              <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-6 sticky top-8">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-50">
                  <div className="p-2 bg-[#FFF9E5] rounded-xl text-[#4A0E0E]"><PlusCircle size={24} /></div>
                  <h2 className="text-xl font-serif text-[#4A0E0E]">New Donation</h2>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-2 gap-3">
                    {categories.map((cat) => (
                      <motion.button 
                        whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}
                        key={cat.id} type="button" 
                        onClick={() => setFormData({...formData, food_type: cat.id, food_category: cat.id})} 
                        className={`flex flex-col items-center justify-center py-4 px-2 rounded-xl border-2 transition-all duration-300 ${formData.food_type === cat.id ? 'bg-[#4A0E0E] border-[#4A0E0E] text-[#FFF9E5] shadow-md' : 'bg-gray-50/50 border-transparent text-gray-600 hover:bg-gray-100'}`}
                      >
                        <span className="text-2xl mb-2">{cat.icon}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider">{cat.label}</span>
                      </motion.button>
                    ))}
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Quantity (Units/KG)</label>
                      <input type="number" required value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: e.target.value})} placeholder="e.g. 50" className="w-full bg-gray-50/80 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] focus:bg-white text-sm transition-all"/>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Expiry Estimate</label>
                      <input type="datetime-local" required value={formData.expiry_time} onChange={(e) => setFormData({...formData, expiry_time: e.target.value})} className="w-full bg-gray-50/80 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] focus:bg-white text-sm text-gray-600 transition-all"/>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Pickup Instructions (Optional)</label>
                      <textarea rows="2" value={formData.instructions} onChange={(e) => setFormData({...formData, instructions: e.target.value})} placeholder="e.g. Ask for manager..." className="w-full bg-gray-50/80 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] focus:bg-white text-sm transition-all resize-none"></textarea>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Set Pickup Location</label>
                      <MapPicker 
                        lat={selectedCoords.lat} 
                        lon={selectedCoords.lon} 
                        onChange={(lat, lon) => setSelectedCoords({ lat, lon })} 
                      />
                    </div>
                  </div>

                  <motion.button 
                    whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
                    disabled={isLoading} 
                    className="w-full mt-4 bg-[#4A0E0E] text-[#EBC06D] font-bold py-3.5 rounded-xl uppercase tracking-wider text-sm shadow-md hover:shadow-lg hover:bg-[#3a0a0a] disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none transition-all flex justify-center items-center h-12"
                  >
                    {isLoading ? <Loader2 className="animate-spin" size={20}/> : "Initialize"}
                  </motion.button>
                </form>
              </div>
            </section>

            <section className="xl:col-span-8">
              <div className="flex justify-between items-center mb-8 bg-white/50 px-6 py-4 rounded-2xl border border-white">
                <h2 className="text-2xl font-serif text-[#4A0E0E] flex items-center gap-3">
                  <Activity className="text-[#EBC06D]" size={24} /> Live Tracking
                </h2>
                <button onClick={fetchLiveDonations} className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg shadow-sm border border-gray-100 hover:shadow-md transition-all text-gray-500 hover:text-[#4A0E0E] text-xs font-bold uppercase tracking-wider">
                  <RefreshCw size={16} className={isFetching ? "animate-spin" : ""} /> Sync
                </button>
              </div>

              {isFetching ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-4 bg-white/50 rounded-3xl border border-white">
                  <Loader2 className="animate-spin text-[#EBC06D]" size={40} />
                  <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Synchronizing...</p>
                </div>
              ) : activeDonations.length === 0 ? (
                <p className="text-gray-400 italic text-center py-12 text-sm">No active donations currently...</p>
              ) : (
                <motion.div 
                  variants={containerVariants}
                  initial="hidden"
                  animate="show"
                  className="grid grid-cols-1 md:grid-cols-2 gap-6"
                >
                  <AnimatePresence>
                    {activeDonations.map((item) => {
                      const ui = getStatusUI(item.status);
                      return (
                        <motion.div 
                          key={item.id}
                          layout
                          variants={itemVariants}
                          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                          className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-300 group flex flex-col relative"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${ui.color} flex items-center gap-2`}>
                              {ui.isPulsing && <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span></span>}
                              {ui.label}
                            </div>
                            <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-300 hover:bg-red-50 hover:text-red-500 rounded-lg transition-colors">
                              <Trash2 size={18} />
                            </button>
                          </div>

                          <div className="mb-2">
                             <h3 className="text-xl font-bold text-gray-800 mb-2">{item.food_type}</h3>
                             <div className="flex items-center gap-2 mt-2">
                               <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                                 {item.food_category.replace('_', ' ')}
                               </span>
                               <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">
                                 {item.quantity} Units
                               </span>
                             </div>
                          </div>

                          <div className="mt-4 bg-[#FFF9E5] border-l-[4px] border-[#EBC06D] p-3 rounded-r-lg shadow-sm">
                            <p className="text-sm font-bold text-[#4A0E0E] leading-snug italic">
                              "{ui.message}"
                            </p>
                          </div>

                          <StatusStepper currentStatus={item.status} />

                          {(item.status === 'ASSIGNED' || item.status === 'PICKED_UP') && (
                            <LiveMissionMap donation={item} />
                          )}

                          <div className="pt-4 mt-auto border-t border-gray-100 space-y-3">
                             <div className="flex items-center gap-3 text-xs font-medium">
                                <div className="p-1.5 bg-red-50 rounded text-red-500"><MapPin size={14} /></div>
                                <span className={item.ngo_name ? "text-gray-700 font-bold" : "text-gray-400"}>
                                  {item.ngo_name || "Awaiting Match..."}
                                </span>
                             </div>
                             <div className="flex items-center gap-3 text-xs font-medium">
                                <div className="p-1.5 bg-blue-50 rounded text-blue-500"><Truck size={14} /></div>
                                <span className={item.volunteer_name ? "text-blue-700 font-bold" : "text-gray-400"}>
                                  {item.volunteer_name || "Finding Transport..."}
                                </span>
                             </div>
                          </div>

                          {item.status === 'CREATED' && (
                            <motion.button 
                              whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                              onClick={() => handleMatch(item.id)} 
                              disabled={isMatching === item.id} 
                              className="w-full mt-6 bg-[#FFF9E5] text-[#4A0E0E] py-3 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-[#EBC06D] hover:shadow-sm transition-all flex items-center justify-center gap-2 border border-[#EBC06D]/30"
                            >
                              {isMatching === item.id ? <Loader2 size={16} className="animate-spin"/> : <Search size={16}/>}
                              Broadcast
                            </motion.button>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </section>
          </div>
        )}

        {/* ===================================== */}
        {/* VIEW 2: HISTORY LOGBOOK TAB           */}
        {/* ===================================== */}
        {activeTab === 'HISTORY' && (
          <motion.section 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-8"
          >
            <h2 className="text-2xl font-serif text-[#4A0E0E] mb-6 flex items-center gap-3">
              <History className="text-[#EBC06D]" size={24} /> Donation Logbook
            </h2>
            
            {historyDonations.length === 0 ? (
              <p className="text-gray-400 italic text-center py-10">No donations completed yet. Start your journey today!</p>
            ) : (
              <div className="space-y-4">
                {historyDonations.map(task => (
                  <div key={task.id} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow">
                    <div>
                      <h4 className="font-bold text-[#4A0E0E] text-lg">{task.food_type}</h4>
                      <p className="text-xs text-gray-500 mt-1">Matched NGO: <span className="font-medium text-gray-700">{task.ngo_name || 'N/A'}</span> • Volunteer: <span className="font-medium text-gray-700">{task.volunteer_name || 'N/A'}</span></p>
                      
                      {/* Precise timestamp UI */}
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-3 font-bold uppercase tracking-wider">
                        <Clock size={12} className="text-[#EBC06D]" />
                        {new Date(task.updated_at || task.created_at || Date.now()).toLocaleString('en-US', {
                          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                        })}
                      </div>
                    </div>
                    
                    <div className="text-green-600 font-bold text-xs uppercase bg-green-50 px-4 py-2 rounded-xl flex items-center gap-2 border border-green-200 shadow-sm">
                      <CheckCircle size={16}/> Delivered
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        )}

      </main>
    </div>
  );
};

export default DonorDashboard;