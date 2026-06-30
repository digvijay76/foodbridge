import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { HeartHandshake, Loader2, MapPin } from 'lucide-react';
import axios from 'axios';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'donor', // default role
    latitude: '',
    longitude: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);

    // Convert string inputs to Numbers to avoid deduction errors
    const finalPayload = {
      ...formData,
      latitude: formData.latitude ? parseFloat(formData.latitude) : null,
      longitude: formData.longitude ? parseFloat(formData.longitude) : null
    };

    try {
      const response = await axios.post('http://localhost:5000/api/auth/register', finalPayload);
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));

      navigate(`/${response.data.user.role}-dashboard`);
    } catch (error) {
      alert(error.response?.data?.message || "Registration failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9E5] flex items-center justify-center p-6">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-[#4A0E0E]/5 p-10">
        <div className="flex flex-col items-center mb-8">
          <HeartHandshake className="text-[#4A0E0E] mb-2" size={48} />
          <h1 className="text-3xl font-serif text-[#4A0E0E]">Create Account</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input 
            type="text" required placeholder="Full Name"
            className="w-full bg-gray-50 p-4 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D]"
            onChange={(e) => setFormData({...formData, name: e.target.value})}
          />
          <input 
            type="email" required placeholder="Email Address"
            className="w-full bg-gray-50 p-4 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D]"
            onChange={(e) => setFormData({...formData, email: e.target.value})}
          />
          <input 
            type="password" required placeholder="Password"
            className="w-full bg-gray-50 p-4 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D]"
            onChange={(e) => setFormData({...formData, password: e.target.value})}
          />

          <select 
            className="w-full bg-gray-50 p-4 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D] font-bold text-[#4A0E0E]"
            value={formData.role}
            onChange={(e) => setFormData({...formData, role: e.target.value})}
          >
            <option value="donor">Donor (Restaurant/Individual)</option>
            <option value="ngo">NGO (Receiver)</option>
            <option value="volunteer">Volunteer (Delivery Partner)</option>
          </select>

          {/* 🟢 THE FIX: Now prompts BOTH Volunteers AND NGOs to set their base location */}
          {(formData.role === 'volunteer' || formData.role === 'ngo') && (
            <div className="space-y-4 p-4 bg-amber-50 rounded-2xl border border-[#EBC06D]/30 animate-in fade-in zoom-in duration-300">
              <div className="flex items-center gap-2 text-[#4A0E0E] font-bold text-xs mb-2">
                <MapPin size={14} /> SET YOUR STARTING BASE
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input 
                  type="number" step="any" required placeholder="Latitude"
                  className="w-full bg-white p-3 rounded-lg text-sm outline-none"
                  onChange={(e) => setFormData({...formData, latitude: e.target.value})}
                />
                <input 
                  type="number" step="any" required placeholder="Longitude"
                  className="w-full bg-white p-3 rounded-lg text-sm outline-none"
                  onChange={(e) => setFormData({...formData, longitude: e.target.value})}
                />
              </div>
            </div>
          )}

          <button 
            disabled={isLoading}
            className="w-full bg-[#4A0E0E] text-[#FFF9E5] py-4 rounded-xl font-bold hover:bg-[#2D0909] transition disabled:bg-gray-400 mt-4"
          >
            {isLoading ? <Loader2 className="animate-spin mx-auto" /> : "Register"}
          </button>
        </form>

        <p className="text-center mt-6 text-sm text-gray-500">
          Already have an account? <Link to="/login" className="text-[#4A0E0E] font-bold underline">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;