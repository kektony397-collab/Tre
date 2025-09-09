import React, { useState, useMemo } from 'react';
import { Bike, Screen } from '../types';
import { BIKE_MODELS } from '../constants';

const BikeSearch: React.FC<{
  setSelectedBike: (bike: Bike) => void;
  setActiveScreen: (screen: Screen) => void;
}> = ({ setSelectedBike, setActiveScreen }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredBikes = useMemo(() => {
    return BIKE_MODELS.filter(bike => 
      bike.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      bike.manufacturer.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm]);

  const handleSelectBike = (bike: Bike) => {
    setSelectedBike(bike);
    setActiveScreen('default');
  };

  return (
    <div className="p-4 pb-20">
      <h1 className="text-2xl font-bold text-center mb-4 font-orbitron">Select Your Bike</h1>
      <div className="mb-4 sticky top-4 bg-brand-bg z-10 py-2">
        <input
          type="text"
          placeholder="Search for bike or manufacturer..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-brand-surface border border-gray-600 rounded-full shadow-sm py-3 px-5 text-brand-text-primary focus:outline-none focus:ring-2 focus:ring-brand-primary focus:border-brand-primary"
        />
      </div>
      <div className="space-y-3">
        {filteredBikes.map(bike => (
          <div
            key={bike.id}
            onClick={() => handleSelectBike(bike)}
            className="p-4 bg-brand-surface rounded-2xl shadow-md border border-gray-700/50 hover:border-brand-primary cursor-pointer transition-all duration-200 transform hover:scale-[1.02]"
          >
            <h2 className="font-bold text-lg text-brand-text-primary">{bike.name}</h2>
            <p className="text-sm text-brand-text-secondary">{bike.manufacturer}</p>
            <p className="text-right font-semibold text-brand-secondary">{bike.mileage} km/l</p>
          </div>
        ))}
         {filteredBikes.length === 0 && (
            <p className="text-center text-brand-text-secondary mt-8">No bikes found matching your search.</p>
        )}
      </div>
    </div>
  );
};

export default BikeSearch;