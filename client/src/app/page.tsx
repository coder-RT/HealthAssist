'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { MagnifyingGlassIcon, BellIcon, BuildingStorefrontIcon, BeakerIcon } from '@heroicons/react/24/outline';

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMedicineId, setLoadingMedicineId] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  
  // Debounce search query for typeahead
  const debouncedQuery = useDebounce(searchQuery, 300);

  // Fetch suggestions as user types
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (debouncedQuery.length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      setIsLoadingSuggestions(true);
      try {
        const res = await fetch(`http://localhost:4002/api/medicines/search?q=${encodeURIComponent(debouncedQuery)}&limit=8`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setSuggestions(data.data.medicines || []);
            setShowSuggestions(true);
            setHighlightedIndex(-1);
          }
        }
      } catch (err) {
        console.error('Suggestion fetch error:', err);
      } finally {
        setIsLoadingSuggestions(false);
      }
    };

    fetchSuggestions();
  }, [debouncedQuery]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) {
      if (e.key === 'Enter') {
        handleSearch();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => 
          prev < suggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0) {
          handleSuggestionClick(suggestions[highlightedIndex]);
        } else {
          handleSearch();
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  const handleSuggestionClick = async (medicine: any) => {
    setSearchQuery(medicine.name);
    setShowSuggestions(false);
    setSearchResults([medicine]);
    handleMedicineClick(medicine);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setShowSuggestions(false);
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`http://localhost:4002/api/medicines/search?q=${encodeURIComponent(searchQuery)}`);
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.data.medicines || []);
        if (data.data.medicines?.length === 0) {
          setError('No medicines found. Try a different search term.');
        }
      } else {
        setError(data.error || 'Search failed');
      }
    } catch (err) {
      console.error('Search error:', err);
      setError('Failed to connect to server. Make sure the server is running on port 4002.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMedicineClick = async (medicine: any) => {
    setLoadingMedicineId(medicine.id);
    setError(null);
    try {
      const res = await fetch(`http://localhost:4002/api/medicines/${medicine.id}`);
      if (!res.ok) {
        throw new Error(`Server error: ${res.status}`);
      }
      const data = await res.json();
      if (data.success && data.data.medicine) {
        setSelectedMedicine(data.data.medicine);
        // Scroll to details
        setTimeout(() => {
          document.getElementById('medicine-details')?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        setError('Failed to load medicine details');
      }
    } catch (err) {
      console.error('Error fetching medicine:', err);
      setError('Failed to load medicine details. Please try again.');
    } finally {
      setLoadingMedicineId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Premium Header */}
      <header className="bg-white/70 backdrop-blur-xl border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between h-16 md:h-18">
            {/* Logo */}
            <a href="#" className="flex items-center gap-2.5 group">
              <div className="relative w-10 h-10">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/25 group-hover:shadow-blue-500/40 transition-shadow"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white font-bold text-lg tracking-tight">H</span>
                </div>
              </div>
              <div className="flex flex-col">
                <span className="font-semibold text-lg text-slate-800 leading-tight tracking-tight">HealthAssist</span>
                <span className="text-[10px] text-slate-400 font-medium tracking-wider uppercase hidden sm:block">WhatsApp Health</span>
              </div>
            </a>
            
            {/* Navigation - Desktop */}
            <nav className="hidden md:flex items-center">
              <div className="flex items-center bg-slate-100/80 rounded-full p-1">
                <a href="#" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full shadow-sm">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                  Dashboard
                </a>
                <a href="#" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-white/60 transition-all">
                  <BellIcon className="w-4 h-4" />
                  Reminders
                </a>
                <a href="/symptoms" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-white/60 transition-all">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  Symptoms
                </a>
                <a href="/lifestyle" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-white/60 transition-all">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                  Lifestyle
                </a>
                <a href="/reports" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-white/60 transition-all">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Reports
                </a>
                <a href="#" className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-full hover:bg-white/60 transition-all">
                  <BuildingStorefrontIcon className="w-4 h-4" />
                  Clinics
                </a>
              </div>
            </nav>
            
            {/* Right Side Actions */}
            <div className="flex items-center gap-3">
              {/* Search Icon - Mobile */}
              <button 
                onClick={() => document.getElementById('search-section')?.scrollIntoView({ behavior: 'smooth' })}
                className="md:hidden w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
              >
                <MagnifyingGlassIcon className="w-5 h-5" />
              </button>
              
              {/* WhatsApp CTA */}
              <a
                href="https://wa.me/14155238886?text=Hi"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-medium rounded-full shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                <span className="hidden lg:inline">Chat Now</span>
              </a>
              
              {/* Mobile Menu Button */}
              <button className="md:hidden w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section with Phone Mockup */}
      <section className="py-12 md:py-20 px-4 overflow-hidden">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
            {/* Left: Text Content */}
            <div className="text-center md:text-left order-2 md:order-1">
              <p className="text-sm font-medium text-emerald-600 mb-3 tracking-wide uppercase">
                WhatsApp-First Healthcare
              </p>
              <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-slate-800 mb-5 leading-tight">
                Your Health,<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
                  One Message Away
                </span>
              </h1>
              <p className="text-lg text-slate-600 mb-8 max-w-lg mx-auto md:mx-0">
                Track vitals, log meals, get medicine info, and see health insights — all through WhatsApp. Your complete health companion.
              </p>
              
              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center md:justify-start mb-8">
                <a
                  href="https://wa.me/14155238886?text=Hi"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-emerald-500 text-white rounded-xl font-semibold hover:bg-emerald-600 transition shadow-lg shadow-emerald-200"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Start on WhatsApp
                </a>
                <button
                  onClick={() => document.getElementById('search-section')?.scrollIntoView({ behavior: 'smooth' })}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white text-slate-700 rounded-xl font-semibold border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition"
                >
                  <MagnifyingGlassIcon className="w-5 h-5" />
                  Search Medicines
                </button>
              </div>

              {/* Trust Indicators */}
              <div className="flex items-center gap-6 justify-center md:justify-start text-sm text-slate-500">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-emerald-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                  </svg>
                  <span>Free to use</span>
                </div>
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
                  </svg>
                  <span>Secure & Private</span>
                </div>
              </div>
            </div>

            {/* Right: Phone Mockup with WhatsApp */}
            <div className="relative order-1 md:order-2 flex justify-center">
              {/* Floating Icons - Cognitive Color Coding */}
              {/* Green = Health/Safety (Top Left) */}
              <div className="absolute -left-4 top-8 md:left-0 w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: '0s', animationDuration: '3s' }}>
                <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              
              {/* Blue = Trust/Information (Top Right) */}
              <div className="absolute -right-4 top-16 md:right-0 w-11 h-11 bg-blue-100 rounded-xl flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: '0.5s', animationDuration: '3.5s' }}>
                <BellIcon className="w-5 h-5 text-blue-600" />
              </div>
              
              {/* Amber = Attention/Caution (Right Middle) */}
              <div className="absolute -right-6 top-1/3 md:-right-2 w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: '1s', animationDuration: '4s' }}>
                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              
              {/* Indigo = Professional/Medical (Left Middle) */}
              <div className="absolute -left-6 top-1/2 md:-left-2 w-11 h-11 bg-indigo-100 rounded-xl flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: '1.5s', animationDuration: '3.2s' }}>
                <BeakerIcon className="w-5 h-5 text-indigo-600" />
              </div>
              
              {/* Teal = Healing/Wellness (Bottom Left) */}
              <div className="absolute -left-2 bottom-24 md:left-4 w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center shadow-lg animate-bounce" style={{ animationDelay: '2s', animationDuration: '3.8s' }}>
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              
              {/* Green WhatsApp Icon (Bottom Right) */}
              <div className="absolute -right-2 bottom-32 md:right-4 w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center shadow-lg animate-pulse">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
              </div>

              {/* Phone Frame */}
              <div className="relative w-[280px] md:w-[320px]">
                {/* Phone Body */}
                <div className="bg-slate-900 rounded-[3rem] p-3 shadow-2xl shadow-slate-400/30">
                  {/* Screen */}
                  <div className="bg-emerald-50 rounded-[2.3rem] overflow-hidden">
                    {/* Status Bar */}
                    <div className="bg-emerald-600 px-6 py-2 flex items-center justify-between text-white text-xs">
                      <span>9:41</span>
                      <div className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12.01 21.49L23.64 7c-.45-.34-4.93-4-11.64-4C5.28 3 .81 6.66.36 7l11.63 14.49.01.01.01-.01z"/></svg>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/></svg>
                      </div>
                    </div>
                    
                    {/* WhatsApp Header */}
                    <div className="bg-emerald-600 px-4 pb-3 pt-1">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold text-sm">H</span>
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-white text-sm">HealthAssist</p>
                          <p className="text-emerald-100 text-xs">online</p>
                        </div>
                        <div className="flex items-center gap-4 text-white">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </div>
                      </div>
                    </div>
                    
                    {/* Chat Messages - Showcase All Features */}
                    <div className="bg-[#e5ded8] bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCI+CjxyZWN0IHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgZmlsbD0iI2U1ZGVkOCI+PC9yZWN0Pgo8Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIxLjUiIGZpbGw9IiNkNWNlYzgiIG9wYWNpdHk9IjAuNSI+PC9jaXJjbGU+Cjwvc3ZnPg==')] p-3 min-h-[320px] md:min-h-[380px] space-y-2 overflow-hidden">
                      
                      {/* Reminder notification - prominent at top */}
                      <div className="flex justify-start">
                        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl rounded-tl-sm px-3 py-2 max-w-[90%] shadow-md">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm">⏰</span>
                            <span className="text-xs font-semibold text-amber-800">Medicine Reminder</span>
                          </div>
                          <p className="text-xs text-slate-800">
                            Time to take <span className="font-medium text-blue-600">Metformin 500mg</span>
                          </p>
                          <div className="mt-1.5 flex gap-2">
                            <span className="text-[9px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-medium">✓ Taken</span>
                            <span className="text-[9px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">Snooze 30m</span>
                          </div>
                          <p className="text-[9px] text-slate-500 text-right mt-1">8:00 AM</p>
                        </div>
                      </div>

                      {/* User confirms taken */}
                      <div className="flex justify-end">
                        <div className="bg-emerald-100 rounded-2xl rounded-tr-sm px-3 py-1.5 max-w-[80%] shadow-sm">
                          <p className="text-xs text-slate-800">Taken ✓</p>
                          <p className="text-[9px] text-slate-500 text-right">8:02 AM</p>
                        </div>
                      </div>

                      {/* User logs BP */}
                      <div className="flex justify-end">
                        <div className="bg-emerald-100 rounded-2xl rounded-tr-sm px-3 py-1.5 max-w-[80%] shadow-sm">
                          <p className="text-xs text-slate-800">Log BP 128/82</p>
                          <p className="text-[9px] text-slate-500 text-right">8:30 AM</p>
                        </div>
                      </div>
                      
                      {/* Bot confirms BP */}
                      <div className="flex justify-start">
                        <div className="bg-white rounded-2xl rounded-tl-sm px-3 py-1.5 max-w-[85%] shadow-sm">
                          <p className="text-xs text-slate-800">
                            ❤️ <span className="font-medium text-indigo-600">BP Logged!</span> 128/82 mmHg
                          </p>
                          <p className="text-[9px] text-emerald-600 mt-0.5">Normal range ✓</p>
                          <p className="text-[9px] text-slate-500 text-right">8:30 AM</p>
                        </div>
                      </div>

                      {/* User logs food */}
                      <div className="flex justify-end">
                        <div className="bg-emerald-100 rounded-2xl rounded-tr-sm px-3 py-1.5 max-w-[80%] shadow-sm">
                          <p className="text-xs text-slate-800">Lunch: dal, roti, salad</p>
                          <p className="text-[9px] text-slate-500 text-right">1:15 PM</p>
                        </div>
                      </div>
                      
                      {/* Bot confirms food */}
                      <div className="flex justify-start">
                        <div className="bg-white rounded-2xl rounded-tl-sm px-3 py-1.5 max-w-[85%] shadow-sm">
                          <p className="text-xs text-slate-800">
                            🥗 <span className="font-medium text-emerald-600">Lunch logged!</span>
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <span className="text-[9px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded">Protein</span>
                            <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">Grains</span>
                            <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded">Salad</span>
                          </div>
                          <p className="text-[9px] text-slate-500 text-right">1:15 PM</p>
                        </div>
                      </div>

                      {/* Bot shows weekly insight */}
                      <div className="flex justify-start">
                        <div className="bg-white rounded-2xl rounded-tl-sm px-3 py-2 max-w-[90%] shadow-sm border-l-2 border-purple-400">
                          <p className="text-xs font-medium text-purple-700 mb-1">📊 Weekly Insight</p>
                          <p className="text-[10px] text-slate-700">Your BP averages <span className="font-medium">5 mmHg lower</span> on days with home-cooked meals!</p>
                          <p className="text-[9px] text-slate-500 text-right mt-1">6:00 PM</p>
                        </div>
                      </div>
                    </div>
                    
                    {/* Chat Input */}
                    <div className="bg-emerald-50 px-3 py-2 flex items-center gap-2">
                      <div className="flex-1 bg-white rounded-full px-4 py-2 text-sm text-slate-400 border border-slate-200">
                        Type a message...
                      </div>
                      <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Home Indicator */}
                <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-32 h-1 bg-slate-700 rounded-full"></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search Section */}
      <section id="search-section" className="py-12 px-4 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-slate-800 mb-3">
            Search Medicine Information
          </h2>
          <p className="text-slate-600 mb-8">
            Look up any medicine to learn about its uses, composition, and safety information.
          </p>

          {/* Search Box with Typeahead */}
          <div className="max-w-xl mx-auto">
            <div className="relative">
              <MagnifyingGlassIcon className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search for a medicine..."
                className="w-full pl-12 pr-32 py-4 rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-slate-800 placeholder:text-slate-400"
                autoComplete="off"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
                {isLoadingSuggestions && (
                  <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                )}
                <button
                  onClick={handleSearch}
                  disabled={isLoading}
                  className="px-6 py-2 bg-gradient-to-r from-blue-500 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-600 hover:to-indigo-700 transition disabled:opacity-50"
                >
                  {isLoading ? 'Searching...' : 'Search'}
                </button>
              </div>

              {/* Typeahead Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div
                  ref={suggestionsRef}
                  className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl z-50 max-h-[400px] overflow-y-auto"
                >
                  {suggestions.map((medicine, index) => (
                    <div
                      key={medicine.id}
                      onClick={() => handleSuggestionClick(medicine)}
                      className={`px-4 py-3 cursor-pointer border-b border-slate-100 last:border-b-0 transition ${
                        index === highlightedIndex
                          ? 'bg-blue-50'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {/* Thumbnail */}
                        <div className="w-10 h-10 flex-shrink-0 rounded-lg overflow-hidden bg-slate-100">
                          {medicine.imageUrl ? (
                            <img 
                              src={medicine.imageUrl} 
                              alt={medicine.name}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <BeakerIcon className="w-5 h-5" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-slate-800 truncate">
                            {medicine.name}
                          </p>
                          <p className="text-sm text-slate-500 truncate">
                            {medicine.marketer || medicine.saltComposition || 'Medicine'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 ml-3">
                          {medicine.price ? (
                            <span className="text-sm font-semibold text-blue-600">₹{medicine.price}</span>
                          ) : null}
                          {medicine.prescriptionRequired && (
                            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">Rx</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="px-4 py-2 bg-slate-50 text-xs text-slate-500 rounded-b-xl">
                    Press ↑↓ to navigate, Enter to select, Esc to close
                  </div>
                </div>
              )}
            </div>
            
            {/* Error Display */}
            {error && (
              <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                {error}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <section className="py-8 px-4">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-xl font-semibold text-slate-800 mb-4">
              Search Results ({searchResults.length})
            </h2>
            <div className="grid gap-3">
              {searchResults.map((medicine) => (
                <div
                  key={medicine.id}
                  onClick={() => handleMedicineClick(medicine)}
                  className={`bg-white rounded-xl p-4 border transition cursor-pointer ${
                    loadingMedicineId === medicine.id 
                      ? 'border-blue-400 bg-blue-50' 
                      : selectedMedicine?.id === medicine.id
                      ? 'border-blue-500 shadow-md'
                      : 'border-slate-200 hover:border-blue-300 hover:shadow-lg'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    {/* Thumbnail */}
                    <div className="w-14 h-14 flex-shrink-0 rounded-xl overflow-hidden bg-slate-100">
                      {medicine.imageUrl ? (
                        <img 
                          src={medicine.imageUrl} 
                          alt={medicine.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400">
                          <BeakerIcon className="w-7 h-7" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-slate-800 truncate">{medicine.name}</h3>
                      <p className="text-sm text-slate-500 truncate">
                        {medicine.marketer || medicine.saltComposition || 'Click for details'}
                      </p>
                    </div>
                    <div className="text-right flex items-center gap-3">
                      {medicine.price ? (
                        <span className="text-lg font-semibold text-blue-600">₹{medicine.price}</span>
                      ) : (
                        <span className="text-sm text-slate-400">Price N/A</span>
                      )}
                      {medicine.prescriptionRequired && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full">Rx</span>
                      )}
                      {loadingMedicineId === medicine.id && (
                        <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Selected Medicine Details */}
      {selectedMedicine && (
        <section id="medicine-details" className="py-8 px-4">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-2xl p-6 border border-blue-200 shadow-lg ring-2 ring-blue-100">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-start gap-4">
                  {/* Medicine Image */}
                  <div className="w-20 h-20 flex-shrink-0 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    {selectedMedicine.imageUrl ? (
                      <img 
                        src={selectedMedicine.imageUrl} 
                        alt={selectedMedicine.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <BeakerIcon className="w-10 h-10" />
                      </div>
                    )}
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">{selectedMedicine.name}</h2>
                    <p className="text-slate-500">{selectedMedicine.marketer || 'Manufacturer not specified'}</p>
                    {selectedMedicine.price && (
                      <p className="text-xl font-bold text-blue-600 mt-1">₹{selectedMedicine.price}</p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedMedicine(null)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {/* Basic Info */}
                <div className="space-y-3">
                  <h3 className="font-semibold text-slate-700">Basic Information</h3>
                  {selectedMedicine.saltComposition && (
                    <p className="text-sm">
                      <span className="text-slate-500">Composition:</span>{' '}
                      <span className="text-slate-800">{selectedMedicine.saltComposition}</span>
                    </p>
                  )}
                  {selectedMedicine.storage && (
                    <p className="text-sm">
                      <span className="text-slate-500">Storage:</span>{' '}
                      <span className="text-slate-800">{selectedMedicine.storage}</span>
                    </p>
                  )}
                  <p className="text-sm">
                    <span className="text-slate-500">Prescription:</span>{' '}
                    <span className={selectedMedicine.prescriptionRequired ? 'text-orange-600' : 'text-green-600'}>
                      {selectedMedicine.prescriptionRequired ? 'Required' : 'Not Required'}
                    </span>
                  </p>
                </div>

                {/* Introduction */}
                {selectedMedicine.introduction && (
                  <div>
                    <h3 className="font-semibold text-slate-700 mb-2">About</h3>
                    <p className="text-sm text-slate-600 line-clamp-6">{selectedMedicine.introduction}</p>
                  </div>
                )}
              </div>

              {/* Disclaimer */}
              <div className="mt-6 p-4 bg-amber-50 rounded-xl border border-amber-200">
                <p className="text-xs text-amber-800">
                  ⚠️ This information is for educational purposes only and is not a substitute for professional medical advice. Please consult a qualified healthcare provider for personalized guidance.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Features Section - Cognitive Color Psychology */}
      <section className="py-16 px-4 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-slate-800 mb-3">Healthcare Made Simple</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">
              Powered by AI, delivered through WhatsApp — your trusted health companion.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Symptom Tracking - Indigo */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-indigo-200 transition group">
              <div className="w-14 h-14 bg-indigo-50 group-hover:bg-indigo-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <svg className="w-7 h-7 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Vital Tracking</h3>
              <p className="text-slate-600 text-sm">
                Log BP, heart rate, temperature and track trends over time with charts.
              </p>
            </div>

            {/* Food & Lifestyle - Emerald */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-emerald-200 transition group">
              <div className="w-14 h-14 bg-emerald-50 group-hover:bg-emerald-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <svg className="w-7 h-7 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Food Logging</h3>
              <p className="text-slate-600 text-sm">
                Track meals, portions, and eating habits to see how diet affects health.
              </p>
            </div>

            {/* Health Reports - Purple */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-purple-200 transition group">
              <div className="w-14 h-14 bg-purple-50 group-hover:bg-purple-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <svg className="w-7 h-7 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Health Reports</h3>
              <p className="text-slate-600 text-sm">
                Weekly summaries with insights on correlations between diet and vitals.
              </p>
            </div>

            {/* Medicine Info - Blue */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-blue-200 transition group">
              <div className="w-14 h-14 bg-blue-50 group-hover:bg-blue-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <BeakerIcon className="w-7 h-7 text-blue-600" />
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Medicine Info</h3>
              <p className="text-slate-600 text-sm">
                Instant access to verified medicine details, uses, and compositions.
              </p>
            </div>
          </div>

          {/* Second Row - Additional Features */}
          <div className="grid md:grid-cols-3 gap-6 mt-6">
            {/* Reminders - Amber */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-amber-200 transition group">
              <div className="w-14 h-14 bg-amber-50 group-hover:bg-amber-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <BellIcon className="w-7 h-7 text-amber-600" />
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Smart Reminders</h3>
              <p className="text-slate-600 text-sm">
                Never miss a dose with personalized WhatsApp reminders.
              </p>
            </div>

            {/* Timeline - Teal */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-teal-200 transition group">
              <div className="w-14 h-14 bg-teal-50 group-hover:bg-teal-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <svg className="w-7 h-7 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Health Timeline</h3>
              <p className="text-slate-600 text-sm">
                See all your health events in one unified chronological view.
              </p>
            </div>

            {/* Clinics - Rose */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 hover:shadow-lg hover:border-rose-200 transition group relative">
              <div className="w-14 h-14 bg-rose-50 group-hover:bg-rose-100 rounded-2xl flex items-center justify-center mb-4 transition">
                <BuildingStorefrontIcon className="w-7 h-7 text-rose-600" />
              </div>
              <h3 className="font-semibold text-lg text-slate-800 mb-2">Nearby Clinics</h3>
              <p className="text-slate-600 text-sm">
                Find verified clinics and pharmacies near you.
              </p>
              <span className="absolute top-4 right-4 text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full font-medium">Soon</span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold text-slate-800 mb-3">How It Works</h2>
            <p className="text-slate-600">Three simple steps to better health management</p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-emerald-600">1</span>
              </div>
              <h3 className="font-semibold text-slate-800 mb-2">Message Us</h3>
              <p className="text-sm text-slate-600">Send "Hi" to our WhatsApp number to start chatting</p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-blue-600">2</span>
              </div>
              <h3 className="font-semibold text-slate-800 mb-2">Ask Questions</h3>
              <p className="text-sm text-slate-600">Ask about any medicine or set up reminders</p>
            </div>
            
            <div className="text-center">
              <div className="w-16 h-16 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-indigo-600">3</span>
              </div>
              <h3 className="font-semibold text-slate-800 mb-2">Stay Informed</h3>
              <p className="text-sm text-slate-600">Get instant responses and timely reminders</p>
            </div>
          </div>
          
          {/* CTA Button */}
          <div className="text-center mt-12">
            <a
              href="https://wa.me/14155238886?text=Hi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-8 py-4 bg-emerald-500 text-white rounded-xl font-semibold hover:bg-emerald-600 transition shadow-lg shadow-emerald-200"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
              Get Started Free
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 bg-slate-900 text-white">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            {/* Brand */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                  <span className="text-white font-bold text-lg">H</span>
                </div>
                <span className="font-semibold text-xl">HealthAssist</span>
              </div>
              <p className="text-slate-400 text-sm max-w-md">
                Your WhatsApp-first health companion. Get medicine information, set reminders, and stay on top of your health — all through messaging.
              </p>
            </div>
            
            {/* Quick Links */}
            <div>
              <h4 className="font-semibold mb-4 text-slate-200">Quick Links</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li><a href="#" className="hover:text-white transition">Home</a></li>
                <li><a href="#search-section" className="hover:text-white transition">Search Medicines</a></li>
                <li><a href="#" className="hover:text-white transition">About Us</a></li>
                <li><a href="#" className="hover:text-white transition">Privacy Policy</a></li>
              </ul>
            </div>
            
            {/* Contact */}
            <div>
              <h4 className="font-semibold mb-4 text-slate-200">Connect</h4>
              <ul className="space-y-2 text-sm text-slate-400">
                <li>
                  <a 
                    href="https://wa.me/14155238886?text=Hi" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-emerald-400 transition"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    WhatsApp
                  </a>
                </li>
                <li><a href="mailto:hello@healthassist.in" className="hover:text-white transition">hello@healthassist.in</a></li>
              </ul>
            </div>
          </div>
          
          {/* Bottom Bar */}
          <div className="pt-8 border-t border-slate-800">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-xs text-slate-500">
                © 2026 HealthAssist. All rights reserved.
              </p>
              <p className="text-xs text-amber-500/80 text-center md:text-right max-w-lg">
                ⚠️ This platform provides health information only and is not a substitute for professional medical advice. Always consult a healthcare provider.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
