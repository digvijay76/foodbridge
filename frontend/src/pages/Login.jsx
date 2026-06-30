import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { HeartHandshake, Loader2, Lock, Mail } from 'lucide-react';
import axios from 'axios';

const Login = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      // Hits your backend login controller
      const response = await axios.post('http://localhost:5000/api/auth/login', formData);
      
      // Store token and user data for the Interceptor and ProtectedRoute
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));

      // Redirect based on the role returned from the database
      const role = response.data.user.role;
      navigate(`/${role}-dashboard`);
    } catch (error) {
      alert(error.response?.data?.message || "Login failed. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9E5] flex items-center justify-center p-6">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-[#4A0E0E]/5 p-10">
        <div className="flex flex-col items-center mb-8">
          <HeartHandshake className="text-[#4A0E0E] mb-2" size={48} />
          <h1 className="text-3xl font-serif text-[#4A0E0E]">Welcome Back</h1>
          <p className="text-gray-400 text-sm mt-2">Log in to your FoodShare account</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="relative">
            <Mail className="absolute left-4 top-4 text-gray-400" size={20} />
            <input 
              type="email" required placeholder="Email Address"
              className="w-full bg-gray-50 p-4 pl-12 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D]"
              onChange={(e) => setFormData({...formData, email: e.target.value})}
            />
          </div>

          <div className="relative">
            <Lock className="absolute left-4 top-4 text-gray-400" size={20} />
            <input 
              type="password" required placeholder="Password"
              className="w-full bg-gray-50 p-4 pl-12 rounded-xl outline-none focus:ring-2 focus:ring-[#EBC06D]"
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
          </div>

          <button 
            disabled={isLoading}
            className="w-full bg-[#4A0E0E] text-[#FFF9E5] py-4 rounded-xl font-bold hover:bg-[#2D0909] transition disabled:bg-gray-400"
          >
            {isLoading ? <Loader2 className="animate-spin mx-auto" /> : "Sign In"}
          </button>
        </form>

        <p className="text-center mt-8 text-sm text-gray-500">
          Don't have an account? <Link to="/register" className="text-[#4A0E0E] font-bold underline">Register here</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;