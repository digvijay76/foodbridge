import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
// NEW: Imported 'Locate' icon from lucide-react
import { Search, Loader2, Locate } from 'lucide-react';

// --- LEAFLET ASSET FIX ---
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

// Helper component to smoothly move the map when coordinates change
const AutoRecenter = ({ position }) => {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.flyTo(position, 15, { animate: true, duration: 1.5 });
    }
  }, [position, map]);
  return null;
};

const MapPicker = ({ lat, lon, onChange }) => {
  const [position, setPosition] = useState([lat || 19.0760, lon || 72.8777]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  
  // NEW: State to show a loading spinner on the GPS button
  const [isLocating, setIsLocating] = useState(false);

  // NEW: Reusable function to fetch live GPS
  const handleCurrentLocation = (isInitialLoad = false) => {
    if (!navigator.geolocation) {
      if (!isInitialLoad) alert("Geolocation is not supported by your browser.");
      return;
    }

    if (!isInitialLoad) setIsLocating(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setPosition([latitude, longitude]); 
        onChange(latitude, longitude); 
        if (!isInitialLoad) setIsLocating(false);
      },
      (err) => {
        console.warn("GPS access denied.");
        if (!isInitialLoad) {
          alert("Unable to fetch location. Please check your browser permissions.");
          setIsLocating(false);
        }
      },
      { enableHighAccuracy: true }
    );
  };

  // Auto-fetch on component mount using the reusable function
  useEffect(() => {
    handleCurrentLocation(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Geocoding function using OpenStreetMap
  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();

      if (data && data.length > 0) {
        const newLat = parseFloat(data[0].lat);
        const newLon = parseFloat(data[0].lon);
        setPosition([newLat, newLon]);
        onChange(newLat, newLon);
      } else {
        alert("Location not found. Try a more specific city or area name.");
      }
    } catch (error) {
      console.error("Geocoding error:", error);
      alert("Failed to search location. Please check your network.");
    } finally {
      setIsSearching(false);
    }
  };

  const LocationMarker = () => {
    useMapEvents({
      click(e) {
        const { lat, lng } = e.latlng;
        setPosition([lat, lng]);
        onChange(lat, lng);
      },
    });

    return (
      <Marker 
        position={position} 
        icon={DefaultIcon}
        draggable={true}
        eventHandlers={{
          dragend: (e) => {
            const marker = e.target;
            const { lat, lng } = marker.getLatLng();
            setPosition([lat, lng]);
            onChange(lat, lng);
          }
        }}
      />
    );
  };

  return (
    <div className="flex flex-col gap-2">
      {/* Search and Action Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input 
            type="text" 
            placeholder="Search address (e.g., Andheri, Mumbai)" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault(); 
                handleSearch();
              }
            }}
            className="w-full bg-white border border-gray-200 p-3 pl-4 pr-10 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] text-sm text-gray-700 shadow-sm transition-all"
          />
        </div>
        
        {/* Search Button */}
        <button 
          type="button" 
          onClick={handleSearch}
          disabled={isSearching}
          title="Search Address"
          className="bg-[#4A0E0E] text-[#EBC06D] p-3 rounded-xl shadow-sm hover:shadow-md hover:bg-[#3a0a0a] disabled:bg-gray-400 transition-all flex items-center justify-center min-w-[48px]"
        >
          {isSearching ? <Loader2 size={20} className="animate-spin" /> : <Search size={20} />}
        </button>

        {/* NEW: Use Current Location Button */}
        <button 
          type="button" 
          onClick={() => handleCurrentLocation(false)}
          disabled={isLocating}
          title="Use My Current Location"
          className="bg-blue-50 text-blue-600 border border-blue-200 p-3 rounded-xl shadow-sm hover:shadow-md hover:bg-blue-600 hover:text-white disabled:bg-gray-100 disabled:text-gray-400 transition-all flex items-center justify-center min-w-[48px]"
        >
          {isLocating ? <Loader2 size={20} className="animate-spin" /> : <Locate size={20} />}
        </button>
      </div>

      {/* The Interactive Map */}
      <div className="h-64 w-full rounded-2xl overflow-hidden border border-gray-200 shadow-inner z-0 relative">
        <MapContainer center={position} zoom={13} style={{ height: '100%', width: '100%' }}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
          <AutoRecenter position={position} />
          <LocationMarker />
        </MapContainer>
        
        <div className="absolute bottom-2 left-0 w-full pointer-events-none z-[1000] flex justify-center">
          <div className="bg-white/90 backdrop-blur-sm px-4 py-1.5 rounded-full shadow-sm border border-gray-200 text-[10px] text-[#4A0E0E] font-bold uppercase tracking-widest pointer-events-auto">
            Drag pin to exact location
          </div>
        </div>
      </div>
    </div>
  );
};

export default MapPicker;