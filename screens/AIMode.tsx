import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useWakeLock } from '../hooks/useLocation';
import { useSpeech } from '../hooks/useSpeech';
import { analyzeDrivingData } from '../services/geminiService';
import { DrivingDataPoint, Bike } from '../types';

interface AIModeProps {
  bike: Bike;
}

const AIMode: React.FC<AIModeProps> = ({ bike }) => {
  const { isTracking, locationData, distance, error, startTracking, stopTracking } = useLocation();
  const { speak, isSpeaking } = useSpeech();
  useWakeLock(isTracking); // Keep screen on while tracking

  const [drivingData, setDrivingData] = useState<DrivingDataPoint[]>([]);
  const [aiSuggestion, setAiSuggestion] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isVoiceAssistantOn, setIsVoiceAssistantOn] = useState(true);

  const lastSpokenDistanceRef = useRef(0);
  const analysisIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const overSpeedingAlertTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Get initial petrol amount from localStorage, similar to DefaultMode
  const [petrolRefilled] = useState<number>(() => {
    try {
        const saved = localStorage.getItem('petrolRefilled');
        return saved ? parseFloat(saved) : 5;
    } catch {
        return 5;
    }
  });

  const remainingRange = Math.max(0, (petrolRefilled * bike.mileage) - distance);

  // Collect driving data when tracking
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTracking) {
      interval = setInterval(() => {
        setDrivingData(prevData => [...prevData, { speed: locationData.speed, timestamp: Date.now() }]);
      }, 3000); // Record data every 3 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTracking, locationData.speed]);

  const handleAnalyze = useCallback(async () => {
    if (drivingData.length < 10 || isLoading || isSpeaking) {
      return;
    }
    setIsLoading(true);
    const suggestion = await analyzeDrivingData(drivingData);
    if (suggestion && !suggestion.toLowerCase().includes("keep up")) {
        setAiSuggestion(suggestion);
        if (isVoiceAssistantOn) {
            speak(suggestion);
        }
    }
    setIsLoading(false);
  }, [drivingData, isLoading, isSpeaking, speak, isVoiceAssistantOn]);

  // Voice alerts and periodic analysis
  useEffect(() => {
    if (isTracking && isVoiceAssistantOn && !isSpeaking) {
      // Distance alert
      const distanceCovered = Math.floor(distance);
      if (distanceCovered > 0 && distanceCovered > lastSpokenDistanceRef.current && distanceCovered % 10 === 0) { // Alert every 10 km
        speak(`You have covered ${distanceCovered} kilometers. Estimated remaining range is ${remainingRange.toFixed(0)} kilometers.`);
        lastSpokenDistanceRef.current = distanceCovered;
      }

      // Rule-based over-speeding alert
      const optimalMax = 55; // Should be dynamic based on bike? For now, hardcoded.
      if (locationData.speed > optimalMax + 5) {
          if (!overSpeedingAlertTimeoutRef.current) {
            overSpeedingAlertTimeoutRef.current = setTimeout(() => {
              if(!isSpeaking) speak("Slow down to improve fuel efficiency.");
            }, 5000); // Trigger alert if speeding for 5 seconds
          }
      } else {
          if (overSpeedingAlertTimeoutRef.current) {
              clearTimeout(overSpeedingAlertTimeoutRef.current);
              overSpeedingAlertTimeoutRef.current = null;
          }
      }
    } else {
        // Clear timeout if tracking stops or voice is off
        if (overSpeedingAlertTimeoutRef.current) {
            clearTimeout(overSpeedingAlertTimeoutRef.current);
            overSpeedingAlertTimeoutRef.current = null;
        }
    }

    // Periodic Gemini analysis
    if (isTracking && isVoiceAssistantOn) {
      if (!analysisIntervalRef.current) {
        analysisIntervalRef.current = setInterval(handleAnalyze, 120000); // Analyze every 2 minutes
      }
    } else {
      if (analysisIntervalRef.current) {
        clearInterval(analysisIntervalRef.current);
        analysisIntervalRef.current = null;
      }
    }
    
    // Cleanup on unmount
    return () => {
        if (analysisIntervalRef.current) clearInterval(analysisIntervalRef.current);
        if (overSpeedingAlertTimeoutRef.current) clearTimeout(overSpeedingAlertTimeoutRef.current);
    }

  }, [distance, isTracking, isSpeaking, speak, locationData.speed, handleAnalyze, remainingRange, isVoiceAssistantOn]);

  const handleStartTracking = () => {
    setDrivingData([]);
    setAiSuggestion('');
    lastSpokenDistanceRef.current = 0;
    startTracking();
  }
  
  const getAIStatus = () => {
    if (isLoading) return "Analyzing...";
    if (isSpeaking) return "Speaking...";
    if (isTracking) return "Listening...";
    return "Ready";
  }

  return (
    <div className="p-4 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold font-orbitron">Honda AI Assistant</h1>
        <p className="text-brand-text-secondary">Your real-time driving coach.</p>
      </div>

      <div className="w-full max-w-sm mx-auto flex justify-between items-center gap-4 p-2 px-4 bg-brand-surface rounded-full">
        <label htmlFor="voice-toggle" className="font-medium text-brand-text-primary">
          Voice Assistant
        </label>
        <button
          id="voice-toggle"
          role="switch"
          aria-checked={isVoiceAssistantOn}
          onClick={() => setIsVoiceAssistantOn(!isVoiceAssistantOn)}
          className={`relative inline-flex items-center h-6 rounded-full w-11 cursor-pointer transition-colors ${isVoiceAssistantOn ? 'bg-brand-secondary' : 'bg-gray-600'}`}
        >
          <span className="sr-only">Enable Voice Assistant</span>
          <span
            className={`inline-block w-4 h-4 transform bg-white rounded-full transition-transform ${isVoiceAssistantOn ? 'translate-x-6' : 'translate-x-1'}`}
          />
        </button>
      </div>
      
      <div className="relative w-full max-w-sm mx-auto text-center font-orbitron p-6 bg-brand-surface rounded-2xl">
         <div className="absolute top-3 right-4 text-xs font-sans px-2 py-1 bg-brand-surface-variant rounded-full">{getAIStatus()}</div>
        <p className="text-brand-text-secondary text-lg">Current Speed</p>
        <p className="text-7xl font-bold text-brand-secondary">{locationData.speed.toFixed(0)}</p>
        <p className="text-2xl text-brand-text-secondary">km/h</p>
        <p className="text-brand-text-secondary text-lg mt-4">Distance</p>
        <p className="text-4xl font-bold text-white">{distance.toFixed(2)} km</p>
      </div>

      <div className="w-full max-w-sm mx-auto flex flex-col gap-4">
        <button
          onClick={isTracking ? stopTracking : handleStartTracking}
          className={`py-3 text-lg font-bold rounded-full transition-transform transform hover:scale-105 ${
            isTracking ? 'bg-brand-accent text-white shadow-lg shadow-brand-accent/30' : 'bg-brand-primary text-white shadow-lg shadow-brand-primary/30'
          }`}
        >
          {isTracking ? 'Stop Session' : 'Start Driving Session'}
        </button>
      </div>

      {aiSuggestion && (
        <div className="w-full max-w-sm mx-auto p-4 bg-brand-surface-variant rounded-2xl border border-brand-secondary/50 transition-opacity duration-500 animate-[fadeIn_0.5s_ease-in-out]">
          <h3 className="font-bold text-brand-secondary mb-2">AI Suggestion</h3>
          <p className="text-brand-text-primary">{aiSuggestion}</p>
        </div>
      )}
      
      {error && <p className="text-brand-accent text-center">{error}</p>}

      <style>{`
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
};

export default AIMode;