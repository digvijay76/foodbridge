import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine'; 

import { 
  LayoutDashboard, HeartHandshake, LogOut, PlusCircle, 
  Loader2, RefreshCw, Truck, MapPin, History, FileText, Settings, Award, Leaf, CheckCircle, Package, Radio, Clock
} from 'lucide-react';
import { createNgoRequest, fetchIncomingDeliveries, fetchMyRequests } from '../services/api';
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
// ROUTING ENGINE (CLEAN VIEW)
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
      lineOptions: { styles: [{ color: '#4A0E0E', weight: 4, opacity: 0.8 }] },
      addWaypoints: false,
      draggableWaypoints: false,
      fitSelectedRoutes: true,
      show: false,
      createMarker: () => null,
      itineraryClassName: 'hidden', 
    }).addTo(map);

    const container = document.querySelector('.leaflet-routing-container');
    if (container) container.style.display = 'none';

    return () => map.removeControl(routingControl);
  }, [map, start, end]);

  return null;
};

// ==========================================
// NGO SPECIFIC LIVE MISSION MAP (CARD LEVEL)
// ==========================================
const NgoLiveMissionMap = ({ delivery }) => {
  const [truckPos, setTruckPos] = useState(null);
  const [missionPhase, setMissionPhase] = useState(delivery.status); 
  const socketRef = useRef(null);

  const pickupLocation = [parseFloat(delivery.pickup_lat), parseFloat(delivery.pickup_lon)];
  const deliveryLocation = delivery.delivery_lat 
    ? [parseFloat(delivery.delivery_lat), parseFloat(delivery.delivery_lon)]
    : [19.0760, 72.8777]; 

  const isEnRouteToNgo = missionPhase === 'PICKED_UP';
  const currentDestination = isEnRouteToNgo ? deliveryLocation : pickupLocation;
  const mapCenter = isEnRouteToNgo ? deliveryLocation : pickupLocation;

  useEffect(() => { setMissionPhase(delivery.status); }, [delivery.status]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const socket = io('http://localhost:5000', { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join-mission', delivery.id);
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
  }, [delivery.id]);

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
          <Popup>{isEnRouteToNgo ? "Your NGO Location" : `Pickup at: ${delivery.donor_name}`}</Popup>
        </Marker>

        {truckPos && (
          <>
            <RoutingMachine start={truckPos} end={currentDestination} />
            <Marker position={truckPos} icon={truckIcon}>
              <Popup>{isEnRouteToNgo ? "Food is heading your way!" : "Volunteer is heading to the donor!"}</Popup>
            </Marker>
            <TruckTracker pos={truckPos} />
          </>
        )}
      </MapContainer>
      
      {!truckPos && (
        <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-sm px-3 py-1 rounded-full text-[10px] font-bold text-gray-500 shadow-sm z-[1000] flex items-center gap-2">
          <Loader2 size={12} className="animate-spin" /> Waiting for GPS...
        </div>
      )}
    </div>
  );
};

// ==========================================
// STATUS STEPPER
// ==========================================
const StatusStepper = ({ currentStatus }) => {
  const steps = [
    { id: 'MATCHED', icon: <HeartHandshake size={14}/> },
    { id: 'ASSIGNED', icon: <Truck size={14}/> },
    { id: 'PICKED_UP', icon: <Package size={14}/> },
    { id: 'DELIVERED', icon: <CheckCircle size={14}/> }
  ];
  const currentIdx = steps.findIndex(s => s.id === currentStatus);

  return (
    <div className="flex items-center justify-between w-full px-4 mt-6 mb-4">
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

const NgoDashboard = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ 
    food_type: '', 
    food_category: 'COOKED_FOOD', 
    required_quantity: '', 
    urgency: 'MEDIUM', 
    required_by: '', 
    location_lat: 19.0760, 
    location_lon: 72.8777 
  });
  
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingTables, setIsFetchingTables] = useState(true);
  const [deliveries, setDeliveries] = useState([]);
  const [myRequests, setMyRequests] = useState([]); 
  
  // 🟢 TAB STATE
  const [activeTab, setActiveTab] = useState('MISSIONS');

  // 🟢 SPLIT DATA FOR TABS
  const activeDeliveries = deliveries.filter(d => d.status !== 'DELIVERED');
  const historyDeliveries = deliveries.filter(d => d.status === 'DELIVERED');

  const loadDashboardData = async () => {
    setIsFetchingTables(true);
    try {
      const [deliveriesData, requestsData] = await Promise.all([
        fetchIncomingDeliveries(),
        fetchMyRequests()
      ]);

      const uniqueDeliveries = Array.from(new Map((deliveriesData.donations || []).map(item => [item.id, item])).values());
      setDeliveries(uniqueDeliveries);
      
      setMyRequests(requestsData.requests || []); 
    } catch (error) {
      console.error("Failed to load dashboard data", error);
    } finally {
      setIsFetchingTables(false);
    }
  };

  useEffect(() => { 
    loadDashboardData(); 
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await createNgoRequest(formData);
      setFormData({ 
        food_type: '', food_category: 'COOKED_FOOD', required_quantity: '', 
        urgency: 'MEDIUM', required_by: '', location_lat: 19.0760, location_lon: 72.8777 
      });
      loadDashboardData(); 
    } catch (error) {
      console.error(error);
      alert("Failed to post request.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const containerVariants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.1 } } };
  const itemVariants = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } } };

  return (
    <div className="flex min-h-screen bg-[#FFF9E5] text-gray-800 font-sans selection:bg-[#EBC06D] selection:text-[#4A0E0E]">
      
      {/* SIDEBAR */}
      <aside className="w-72 bg-[#4A0E0E] text-[#FFF9E5] hidden lg:flex flex-col shadow-2xl shrink-0 z-20">
        <div className="p-8">
          <motion.h2 initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="text-2xl font-serif border-b border-[#EBC06D]/20 pb-6 flex items-center gap-3 italic tracking-tight">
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
            <LayoutDashboard size={20} /> <span className="font-semibold text-sm tracking-wide">Mission Control</span>
          </button>

          {/* Rescue History Button */}
          <button 
            onClick={() => setActiveTab('HISTORY')}
            className={`w-full flex items-center gap-4 p-4 rounded-xl transition-all shadow-inner ${
              activeTab === 'HISTORY' ? 'bg-[#FFF9E5]/10 text-[#EBC06D]' : 'text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5'
            }`}
          >
            <History size={20} /> <span className="font-semibold text-sm tracking-wide">Rescue History</span>
          </button>

          <button className="w-full flex items-center gap-4 p-4 rounded-xl text-[#FFF9E5]/50 hover:text-[#EBC06D] hover:bg-[#FFF9E5]/5 transition-all mt-8">
            <Settings size={20} /> <span className="font-semibold text-sm tracking-wide">Settings</span>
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
            <span className="text-[#EBC06D] font-bold tracking-[0.2em] text-xs uppercase block mb-2">Community Support</span>
            <h1 className="text-4xl font-serif text-[#4A0E0E]">
              {activeTab === 'MISSIONS' ? 'Fleet Command' : 'Rescue Logbook'}
            </h1>
          </motion.div>

          <div className="flex flex-wrap gap-4">
             <div className="bg-white px-6 py-4 rounded-2xl shadow-sm border border-gray-100 min-w-[160px] flex items-center gap-4">
                <div className="p-3 bg-green-50 rounded-full text-green-600"><Leaf size={24}/></div>
                <div>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-0.5">Waste Diverted</p>
                  <div className="text-2xl font-serif text-[#4A0E0E]">850 <span className="text-xs font-sans text-gray-500 font-medium">kg</span></div>
                </div>
             </div>
             <div className="bg-[#EBC06D] px-6 py-4 rounded-2xl shadow-md min-w-[160px]">
                <p className="text-[10px] font-bold text-[#4A0E0E]/60 uppercase tracking-wider mb-0.5">Live Rescues</p>
                <div className="text-2xl font-serif text-[#4A0E0E]">{activeDeliveries.length} <span className="text-xs font-sans text-[#4A0E0E]/80 font-medium">active</span></div>
             </div>
          </div>
        </header>

        {/* ===================================== */}
        {/* VIEW 1: ACTIVE MISSIONS TAB           */}
        {/* ===================================== */}
        {activeTab === 'MISSIONS' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            
            {/* REQUEST FORM */}
            <section className="xl:col-span-4">
              <div className="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-6 sticky top-8">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-50">
                  <div className="p-2 bg-[#FFF9E5] rounded-xl text-[#4A0E0E]"><PlusCircle size={20} /></div>
                  <h2 className="text-xl font-serif text-[#4A0E0E]">New Request</h2>
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Food Type</label>
                    <input type="text" required placeholder="e.g. Dinner Thalis" value={formData.food_type} onChange={(e) => setFormData({...formData, food_type: e.target.value})} className="w-full bg-gray-50 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-sm transition-all"/>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Category</label>
                      <select value={formData.food_category} onChange={(e) => setFormData({...formData, food_category: e.target.value})} className="w-full bg-gray-50 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-xs font-bold uppercase transition-all">
                        <option value="RAW_INGREDIENTS">Raw</option>
                        <option value="COOKED_FOOD">Cooked</option>
                        <option value="PACKAGED_FOOD">Packaged</option>
                        <option value="BEVERAGES">Drinks</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Urgency</label>
                      <select value={formData.urgency} onChange={(e) => setFormData({...formData, urgency: e.target.value})} className="w-full bg-gray-50 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-xs font-bold uppercase transition-all">
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Quantity</label>
                    <input type="number" required placeholder="e.g. 100" value={formData.required_quantity} onChange={(e) => setFormData({...formData, required_quantity: e.target.value})} className="w-full bg-gray-50 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-sm transition-all"/>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Required By</label>
                    <input type="datetime-local" required value={formData.required_by} onChange={(e) => setFormData({...formData, required_by: e.target.value})} className="w-full bg-gray-50 border border-gray-100 p-3 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-sm transition-all"/>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-2 block px-1">Delivery Destination</label>
                    <MapPicker lat={formData.location_lat} lon={formData.location_lon} onChange={(lat, lon) => setFormData({...formData, location_lat: lat, location_lon: lon})} />
                  </div>
                  <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} disabled={isLoading} className="w-full mt-4 bg-[#4A0E0E] text-[#EBC06D] font-bold py-3.5 rounded-xl uppercase tracking-wider text-sm shadow-md hover:shadow-lg transition-all flex justify-center items-center h-12">
                    {isLoading ? <Loader2 className="animate-spin" size={20}/> : "Broadcast Request"}
                  </motion.button>
                </form>
              </div>
            </section>

            {/* INCOMING RESCUES */}
            <section className="xl:col-span-8 flex flex-col gap-6">
              <div className="flex justify-between items-center mb-2 px-4">
                <h2 className="text-2xl font-serif text-[#4A0E0E] flex items-center gap-3">
                  <Truck className="text-[#EBC06D]" size={24} /> Incoming Rescues
                </h2>
                <button onClick={loadDashboardData} className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg shadow-sm border border-gray-100 hover:shadow-md transition-all text-gray-500 hover:text-[#4A0E0E] text-xs font-bold uppercase tracking-wider">
                  <RefreshCw size={16} className={isFetchingTables ? "animate-spin" : ""} /> Sync
                </button>
              </div>

              {isFetchingTables ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 className="animate-spin text-[#EBC06D]" size={40} />
                </div>
              ) : activeDeliveries.length === 0 ? (
                <p className="text-gray-400 italic text-center py-12 text-sm">No incoming rescues found nearby...</p>
              ) : (
                <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <AnimatePresence>
                    {activeDeliveries.map((item) => {
                      const ui = getStatusUI(item.status);
                      return (
                        <motion.div 
                          key={item.id} layout variants={itemVariants}
                          exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                          className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-all duration-300 group flex flex-col relative"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className={`px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${ui.color} flex items-center gap-2`}>
                              {ui.isPulsing && <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span><span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span></span>}
                              {ui.label}
                            </div>
                          </div>

                          <div className="mb-2">
                             <h3 className="text-xl font-bold text-gray-800 mb-2">{item.food_type}</h3>
                             <div className="flex items-center gap-2 mt-2">
                               <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">{item.food_category.replace('_', ' ')}</span>
                               <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider">{item.quantity} Units</span>
                             </div>
                          </div>

                          <StatusStepper currentStatus={item.status} />

                          {(item.status === 'ASSIGNED' || item.status === 'PICKED_UP') && (
                            <NgoLiveMissionMap delivery={item} />
                          )}

                          <div className="pt-4 mt-auto border-t border-gray-100 space-y-3">
                             <div className="flex items-center gap-3 text-xs font-medium">
                                <div className="p-1.5 bg-red-50 rounded text-red-500"><MapPin size={14} /></div>
                                <span className="text-gray-700 font-bold">Donor: {item.donor_name}</span>
                             </div>
                             <div className="flex items-center gap-3 text-xs font-medium">
                                <div className="p-1.5 bg-blue-50 rounded text-blue-500"><Truck size={14} /></div>
                                <span className={item.volunteer_name ? "text-blue-700 font-bold" : "text-gray-400"}>
                                  Partner: {item.volunteer_name || "Finding Transport..."}
                                </span>
                             </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </motion.div>
              )}

              {/* PENDING REQUESTS */}
              <div className="flex justify-between items-center mb-2 px-4 mt-8 border-t border-gray-200 pt-8">
                <h2 className="text-2xl font-serif text-[#4A0E0E] flex items-center gap-3">
                  <Radio className="text-[#EBC06D] animate-pulse" size={24} /> Pending Broadcasts
                </h2>
              </div>

              {myRequests.filter(req => req.status === 'OPEN').length === 0 ? (
                <p className="text-gray-400 italic px-4 text-sm">No open requests broadcasting right now...</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {myRequests.filter(req => req.status === 'OPEN').map((req) => (
                    <div key={req.id} className="bg-[#FFF9E5]/50 rounded-3xl p-6 shadow-sm border border-[#EBC06D]/30 relative overflow-hidden">
                      <div className="absolute top-0 right-0 bg-[#EBC06D] text-[#4A0E0E] px-3 py-1 rounded-bl-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-current opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
                        </span>
                        Searching for Donor
                      </div>
                      <h3 className="text-xl font-bold text-[#4A0E0E] mb-1">{req.food_type}</h3>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="bg-white text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider shadow-sm">
                          {req.food_category.replace('_', ' ')}
                        </span>
                        <span className="bg-white text-gray-600 px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider shadow-sm">
                          {req.required_quantity} Units Needed
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-4 font-medium flex items-center gap-2">
                        <span className="text-red-500">Urgency:</span> {req.urgency}
                      </p>
                    </div>
                  ))}
                </div>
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
              <History className="text-[#EBC06D]" size={24} /> Rescue Logbook
            </h2>
            
            {historyDeliveries.length === 0 ? (
              <p className="text-gray-400 italic text-center py-10">No rescues completed yet.</p>
            ) : (
              <div className="space-y-4">
                {historyDeliveries.map(task => (
                  <div key={task.id} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-md transition-shadow">
                    <div>
                      <h4 className="font-bold text-[#4A0E0E] text-lg">{task.food_type}</h4>
                      <p className="text-xs text-gray-500 mt-1">Donor: <span className="font-medium text-gray-700">{task.donor_name}</span> • Volunteer: <span className="font-medium text-gray-700">{task.volunteer_name || 'N/A'}</span></p>
                      
                      {/* 🟢 FIXED: Now uses the actual delivery time from the database instead of current time */}
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-400 mt-3 font-bold uppercase tracking-wider">
                        <Clock size={12} className="text-[#EBC06D]" />
                        {new Date(task.delivered_at || task.assigned_at || Date.now()).toLocaleString('en-US', {
                          month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
                        })}
                      </div>
                    </div>
                    
                    <div className="text-green-600 font-bold text-xs uppercase bg-green-50 px-4 py-2 rounded-xl flex items-center gap-2 border border-green-200 shadow-sm">
                      <CheckCircle size={16}/> Received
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

export default NgoDashboard;