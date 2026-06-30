import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine'; 
import { 
  LayoutDashboard, MapPin, CheckCircle, Package, Truck, Loader2, HeartHandshake, LogOut, Navigation,
  History, Settings, Award, Power, Radio, Phone, ChevronRight, Clock 
} from 'lucide-react';
import { fetchMyAssignments, updateAssignmentStatus, updateVolunteerStatus } from '../services/api';
import { getStatusUI } from '../utils/statusMapper'; 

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

// Custom icons for the mission map
const truckIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/1048/1048314.png',
  iconSize: [35, 35],
  iconAnchor: [17, 17]
});

// ==========================================
// SWIPE-TO-COMPLETE COMPONENT
// ==========================================
const SwipeToComplete = ({ onComplete, text, baseColor, thumbColor, isProcessing }) => {
  const [isSwiped, setIsSwiped] = useState(false);
  const constraintsRef = useRef(null);

  const handleDragEnd = (event, info) => {
    if (info.offset.x > 150) {
      setIsSwiped(true);
      onComplete();
    }
  };

  return (
    <div ref={constraintsRef} className={`relative w-full h-14 rounded-xl ${baseColor} flex items-center justify-center overflow-hidden shadow-inner border border-black/5 mt-4`}>
      <span className="text-white/90 font-bold tracking-[0.2em] text-[10px] uppercase ml-10">
        {isProcessing ? "Processing..." : text}
      </span>
      
      {!isProcessing && (
        <motion.div
          drag="x"
          dragConstraints={constraintsRef}
          dragElastic={0.1}
          dragSnapToOrigin={!isSwiped}
          onDragEnd={handleDragEnd}
          whileTap={{ scale: 0.95 }}
          className={`absolute left-1 top-1 bottom-1 w-14 rounded-lg ${thumbColor} flex items-center justify-center cursor-grab active:cursor-grabbing shadow-sm z-10`}
        >
          <ChevronRight className="text-white" size={24} />
          <ChevronRight className="text-white/50 -ml-4" size={24} />
        </motion.div>
      )}
    </div>
  );
};

// ==========================================
// ROUTING ENGINE COMPONENT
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
        styles: [{ color: '#4A0E0E', weight: 6, opacity: 0.8 }]
      },
      addWaypoints: false,
      draggableWaypoints: false,
      fitSelectedRoutes: true,
      show: true, 
      createMarker: () => null 
    }).addTo(map);

    return () => map.removeControl(routingControl);
  }, [map, start, end]);

  return null;
};

const VolunteerDashboard = () => {
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  
  // 🟢 NEW: State to manage which tab is visible
  const [activeTab, setActiveTab] = useState('MISSIONS'); 

  const [isOnline, setIsOnline] = useState(() => {
    const savedStatus = localStorage.getItem('volunteer_online_status');
    return savedStatus === 'true'; 
  });
  
  const [currentPos, setCurrentPos] = useState(null);
  const socketRef = useRef(null);
  const watchIdRef = useRef(null);
  const navigate = useNavigate();

  const latestPosRef = useRef(null);
  const activeMissionRef = useRef(null);

  // 🟢 Filter tasks into two piles: Active vs History
  const activeTasks = assignments.filter(task => task.status !== 'DELIVERED');
  const historyTasks = assignments.filter(task => task.status === 'DELIVERED');

  const activeMission = activeTasks.find(a => ['ASSIGNED', 'PICKED_UP'].includes(a.status));

  useEffect(() => {
    activeMissionRef.current = activeMission;
  }, [activeMission]);

  useEffect(() => {
    localStorage.setItem('volunteer_online_status', isOnline);
  }, [isOnline]);

  const loadAssignments = async () => {
    setIsLoading(true); 
    try {
      const data = await fetchMyAssignments();
      const uniqueAssignments = Array.from(new Map((data.assignments || []).map(item => [item.id, item])).values());
      setAssignments(uniqueAssignments);
    } catch (error) {
      console.error("Failed to load assignments");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let intervalId = null;

    const syncStatusWithDatabase = async () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (position) => {
          try {
            const { latitude, longitude } = position.coords;
            setCurrentPos([latitude, longitude]);
            latestPosRef.current = { lat: latitude, lon: longitude };
            
            const isBusy = !!activeMissionRef.current;
            await updateVolunteerStatus({
              latitude,
              longitude,
              is_available: isOnline && !isBusy 
            });
          } catch (err) {
            console.error("DB Sync failed:", err);
          }
        });
      }
    };

    syncStatusWithDatabase();
    loadAssignments();

    if (isOnline) {
      const token = localStorage.getItem('token');
      socketRef.current = io('http://localhost:5000', { auth: { token } });

      socketRef.current.on('connect', () => {
        console.log("🟢 [Live] Connected to tracking server");
      });

      const pingServer = () => {
        if (!latestPosRef.current) return; 

        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const mission = activeMissionRef.current;
        
        const targetMissionId = mission ? (mission.donation_id || mission.id) : null;
        
        if (targetMissionId) {
          socketRef.current.emit('volunteer_location_update', {
            volunteer_id: user.id,
            lat: latestPosRef.current.lat,
            lon: latestPosRef.current.lon,
            activeDonationId: targetMissionId 
          });
        }
      };

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            setCurrentPos([latitude, longitude]);
            latestPosRef.current = { lat: latitude, lon: longitude };
            pingServer(); 
            intervalId = setInterval(pingServer, 4000);
          },
          (err) => console.error("Initial GPS Error:", err),
          { enableHighAccuracy: true }
        );

        watchIdRef.current = navigator.geolocation.watchPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            setCurrentPos([latitude, longitude]);
            latestPosRef.current = { lat: latitude, lon: longitude };
            pingServer(); 
          },
          (err) => console.error("GPS Watch Error:", err),
          { enableHighAccuracy: true, distanceFilter: 10 }
        );
      }
    } else {
      if (socketRef.current) socketRef.current.disconnect();
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      if (intervalId) clearInterval(intervalId);
    }

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      if (intervalId) clearInterval(intervalId);
    };
  }, [isOnline]); 

  // ==========================================
  // TAB CLOSE SAFEGUARD (Anti-Ghost Volunteer)
  // ==========================================
  useEffect(() => {
    const handleTabClose = () => {
      if (isOnline) {
        const token = localStorage.getItem('token');
        fetch('http://localhost:5000/api/auth/update-location', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ 
            is_available: false, 
            latitude: latestPosRef.current?.lat || null,
            longitude: latestPosRef.current?.lon || null
          }),
          keepalive: true 
        }).catch(err => console.log("Tab close sync failed", err));
      }
    };

    window.addEventListener('beforeunload', handleTabClose);
    return () => window.removeEventListener('beforeunload', handleTabClose);
  }, [isOnline]);

  const handleStatusUpdate = async (id, newStatus) => {
    setProcessingId(id);
    try {
      await updateAssignmentStatus(id, newStatus);
      await loadAssignments(); 
      if (navigator.geolocation) {
         navigator.geolocation.getCurrentPosition((pos) => {
           updateVolunteerStatus({
             latitude: pos.coords.latitude,
             longitude: pos.coords.longitude,
             is_available: isOnline && (newStatus === 'DELIVERED') 
           });
         });
      }
    } catch (error) {
      alert("Status update failed.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleLogout = async () => {
    try {
      await updateVolunteerStatus({
        latitude: latestPosRef.current?.lat || null,
        longitude: latestPosRef.current?.lon || null,
        is_available: false 
      });
    } catch (err) {
      console.error("Failed to sync offline status on logout");
    }

    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('volunteer_online_status');
    navigate('/login');
  };

  const getDestination = () => {
    if (!activeMission) return null;
    return activeMission.status === 'ASSIGNED' 
      ? [parseFloat(activeMission.pickup_lat), parseFloat(activeMission.pickup_lon)]
      : [parseFloat(activeMission.delivery_lat), parseFloat(activeMission.delivery_lon)];
  };

  const destination = getDestination();

  const openInMaps = (lat, lon) => {
    if (!lat || !lon) return alert("Coordinates not available.");
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=driving`, '_blank', 'noopener,noreferrer');
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, scale: 0.95, y: 20 }, show: { opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } } };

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
            <LayoutDashboard size={20} /> <span className="font-semibold tracking-wide text-sm">Active Missions</span>
          </button>

          {/* Delivery Log (History) Button */}
          <button 
            onClick={() => setActiveTab('HISTORY')}
            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all shadow-inner ${
              activeTab === 'HISTORY' ? 'bg-[#FFF9E5]/10 text-[#EBC06D]' : 'text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5'
            }`}
          >
            <History size={20} /> <span className="font-semibold tracking-wide text-sm">Delivery Log</span>
          </button>

          <button className="w-full flex items-center gap-4 p-4 rounded-xl text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5 transition-all">
            <Award size={20} /> <span className="font-semibold tracking-wide text-sm">Hero Badges</span>
          </button>
        </nav>

        <div className="p-8 border-t border-[#FFF9E5]/5">
          <button onClick={handleLogout} className="flex items-center gap-3 text-[#FFF9E5]/40 hover:text-red-400 transition-colors w-full group">
            <LogOut size={20} className="group-hover:-translate-x-1 transition-transform" /> 
            <span className="font-bold text-sm">Sign Out</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 lg:p-10 overflow-y-auto pb-24 lg:pb-10">
        <header className="mb-10 flex flex-col xl:flex-row justify-between items-start xl:items-end gap-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <span className="text-[#EBC06D] font-bold tracking-[0.2em] text-xs uppercase block mb-2">Logistics Partner</span>
            <h1 className="text-4xl font-serif text-[#4A0E0E]">
              {activeTab === 'MISSIONS' ? 'Delivery Manifest' : 'Delivery History'}
            </h1>
          </motion.div>

          <div className="flex flex-wrap items-center gap-4">
             <button 
                onClick={() => setIsOnline(!isOnline)}
                className={`flex items-center gap-3 px-6 py-4 rounded-2xl font-bold text-sm transition-all duration-500 shadow-md ${
                  isOnline 
                    ? 'bg-green-500 text-white shadow-green-100' 
                    : 'bg-white text-gray-400 border border-gray-100'
                }`}
              >
                {isOnline ? <Radio className="animate-pulse" size={18} /> : <Power size={18} />}
                {isOnline ? "ONLINE" : "GO ONLINE"}
              </button>

             <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-gray-100 min-w-[160px] flex items-center gap-4">
                <div className="p-3 bg-green-50 rounded-full text-green-600"><Truck size={24}/></div>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Deliveries</p>
                  <div className="text-2xl font-serif text-[#4A0E0E]">{historyTasks.length} <span className="text-xs font-sans text-gray-500 font-medium">total</span></div>
                </div>
             </div>
          </div>
        </header>

        {/* ===================================== */}
        {/* VIEW 1: ACTIVE MISSIONS TAB           */}
        {/* ===================================== */}
        {activeTab === 'MISSIONS' && (
          <>
            {isOnline && activeMission && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                className="mb-8 bg-amber-50 border-l-[4px] border-amber-500 p-4 rounded-r-2xl shadow-sm flex items-start gap-4"
              >
                <span className="text-2xl pt-1">⚠️</span>
                <div>
                  <h3 className="text-amber-800 font-bold text-sm uppercase tracking-wider mb-1">
                    Live Tracking Active
                  </h3>
                  <p className="text-amber-700/80 text-xs font-medium">
                    Please leave this tab open and do not lock your screen while driving. Mobile browsers pause GPS updates when running in the background.
                  </p>
                </div>
              </motion.div>
            )}

            <AnimatePresence>
              {activeMission && isOnline && currentPos && destination && (
                <motion.section 
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                  className="mb-10 bg-white rounded-[2.5rem] p-6 shadow-xl border border-[#EBC06D]/20 overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-4 px-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-[#FFF9E5] rounded-lg text-[#4A0E0E]"><Navigation size={20} /></div>
                      <h2 className="text-xl font-serif text-[#4A0E0E]">
                        {activeMission.status === 'ASSIGNED' ? 'Route to Pickup' : 'Route to NGO'}
                      </h2>
                    </div>
                    <div className="bg-[#4A0E0E] text-[#EBC06D] px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-widest">
                      Live Navigation
                    </div>
                  </div>

                  <div className="h-[400px] w-full rounded-2xl overflow-hidden z-0 shadow-inner relative">
                    <MapContainer center={currentPos} zoom={15} style={{ height: '100%', width: '100%' }}>
                      <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
                      <RoutingMachine start={currentPos} end={destination} />
                      <Marker position={currentPos} icon={truckIcon}>
                        <Popup><span className="font-bold">Your Location</span></Popup>
                      </Marker>
                      <Marker position={destination}>
                        <Popup>
                          <span className="font-bold">
                            {activeMission.status === 'ASSIGNED' ? 'Donor Pickup' : 'NGO Delivery'}
                          </span>
                        </Popup>
                      </Marker>
                    </MapContainer>
                  </div>
                </motion.section>
              )}
            </AnimatePresence>

            <section>
              {isLoading ? (
                <div className="flex flex-col items-center justify-center py-32 space-y-4 bg-white/50 rounded-[2rem] border border-white">
                  <Loader2 className="animate-spin text-[#EBC06D]" size={40} />
                  <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Loading Manifest...</p>
                </div>
              ) : activeTasks.length === 0 ? (
                <div className="text-center py-20 bg-white/50 rounded-[2rem] border border-white">
                  <p className="text-gray-400 font-medium">No active missions right now. Keep your toggle online to receive pings!</p>
                </div>
              ) : (
                <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  <AnimatePresence>
                    {activeTasks.map((task) => {
                      const ui = getStatusUI(task.status);
                      const isHeadingToDonor = task.status === 'ASSIGNED';
                      const isHeadingToNgo = task.status === 'PICKED_UP';
                      const targetLat = isHeadingToDonor ? task.pickup_lat : task.delivery_lat;
                      const targetLon = isHeadingToDonor ? task.pickup_lon : task.delivery_lon;

                      return (
                        <motion.div key={task.id} variants={itemVariants} className="bg-white rounded-[2rem] shadow-sm border border-gray-100 overflow-hidden flex flex-col hover:shadow-lg transition-shadow duration-300">
                          <div className={`py-3 px-6 text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${ui.color}`}>
                            {ui.isPulsing && <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span></span>}
                            {ui.label}
                          </div>

                          <div className="p-6 flex-1 flex flex-col">
                            <div className="flex justify-between items-start mb-6">
                              <div>
                                <h3 className="text-xl font-bold text-[#4A0E0E] mb-2">{task.food_type}</h3>
                                <span className="inline-block bg-gray-100 text-gray-600 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider">
                                   {task.food_category.replace('_', ' ')}
                                </span>
                              </div>
                              <div className="bg-gray-50 p-3 rounded-xl text-2xl shadow-inner">
                                {task.food_category === 'COOKED_FOOD' ? '🥘' : '📦'}
                              </div>
                            </div>
                            
                            <div className="space-y-4 mb-8 flex-1">
                              <div className={`p-4 rounded-xl border relative overflow-hidden group ${isHeadingToDonor ? 'bg-red-50/50 border-red-100/50' : 'bg-gray-50 border-gray-100 opacity-60'}`}>
                                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity"><Package size={32} className={isHeadingToDonor ? "text-red-900" : "text-gray-500"}/></div>
                                <div className="flex justify-between items-start mb-2 relative z-10">
                                  <span className={`text-[10px] font-bold uppercase tracking-widest ${isHeadingToDonor ? 'text-red-500' : 'text-gray-400'}`}>Pickup Origin</span>
                                </div>
                                <p className="text-base font-serif font-bold text-[#4A0E0E] relative z-10">{task.donor_name}</p>
                              </div>

                              <div className={`p-4 rounded-xl border relative overflow-hidden group ${isHeadingToNgo ? 'bg-[#FFF9E5] border-[#EBC06D]/30' : 'bg-gray-50 border-gray-100 opacity-60'}`}>
                                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity"><MapPin size={32} className={isHeadingToNgo ? "text-[#EBC06D]" : "text-gray-500"}/></div>
                                <div className="flex justify-between items-start mb-2 relative z-10">
                                  <span className={`text-[10px] font-bold uppercase tracking-widest ${isHeadingToNgo ? 'text-green-600' : 'text-gray-400'}`}>Destination</span>
                                </div>
                                <p className="text-base font-serif font-bold text-[#4A0E0E] relative z-10">{task.ngo_name}</p>
                              </div>
                            </div>

                            <div className="flex gap-3 mb-4">
                              <button 
                                onClick={() => openInMaps(targetLat, targetLon)}
                                className="flex-1 bg-green-50 text-green-700 font-bold py-3.5 rounded-xl text-xs uppercase tracking-widest shadow-sm hover:bg-green-100 flex justify-center items-center gap-2 border border-green-200 transition-all"
                              >
                                <Navigation size={16} /> Navigate
                              </button>
                              
                              <a href="tel:+919876543210" className="w-14 bg-gray-50 text-gray-600 flex justify-center items-center rounded-xl shadow-sm border border-gray-200 hover:bg-gray-100 transition-colors">
                                <Phone size={18} />
                              </a>
                            </div>

                            {isHeadingToDonor && (
                              <SwipeToComplete 
                                text="Swipe to Pick Up" 
                                baseColor="bg-[#EBC06D]" 
                                thumbColor="bg-amber-400"
                                isProcessing={processingId === task.id}
                                onComplete={() => handleStatusUpdate(task.id, 'PICKED_UP')} 
                              />
                            )}

                            {isHeadingToNgo && (
                              <SwipeToComplete 
                                text="Swipe to Deliver" 
                                baseColor="bg-[#4A0E0E]" 
                                thumbColor="bg-[#3a0a0a]"
                                isProcessing={processingId === task.id}
                                onComplete={() => handleStatusUpdate(task.id, 'DELIVERED')} 
                              />
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}
            </section>
          </>
        )}

        {/* ===================================== */}
        {/* VIEW 2: DELIVERY HISTORY TAB          */}
        {/* ===================================== */}
        {activeTab === 'HISTORY' && (
          <motion.section 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-8"
          >
            <h2 className="text-2xl font-serif text-[#4A0E0E] mb-6 flex items-center gap-3">
              <History className="text-[#EBC06D]" size={24} /> Logbook
            </h2>
            
            {historyTasks.length === 0 ? (
              <p className="text-gray-400 italic text-center py-10">No deliveries completed yet. Time to hit the road!</p>
            ) : (
              <div className="space-y-4">
                {historyTasks.map(task => (
                  <div key={task.id} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow">
                    <div>
                      <h4 className="font-bold text-[#4A0E0E] text-lg">{task.food_type}</h4>
                      <p className="text-xs text-gray-500 mt-1">From: <span className="font-medium text-gray-700">{task.donor_name}</span> → To: <span className="font-medium text-gray-700">{task.ngo_name}</span></p>
                      
                      {/* 🟢 FIXED: Now uses the actual delivery time from the database instead of current time */}
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-3 font-bold uppercase tracking-wider">
                        <Clock size={12} className="text-[#EBC06D]" />
                        {new Date(task.delivered_at || task.assigned_at || Date.now()).toLocaleString('en-US', {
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

export default VolunteerDashboard;