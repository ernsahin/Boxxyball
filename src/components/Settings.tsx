import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useGameAudio } from '@/hooks/useGameAudio';

interface SettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Settings: React.FC<SettingsProps> = ({ isOpen, onClose }) => {
  const { playClick } = useGameAudio();
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [showControls, setShowControls] = useState(false);

  const handleClose = () => {
    playClick();
    onClose();
  };

  const toggleAudio = () => {
    playClick();
    setAudioEnabled(!audioEnabled);
    // In a real implementation, this would control audio globally
  };

  const toggleControls = () => {
    playClick();
    setShowControls(!showControls);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="absolute inset-0 bg-cardboard-dark/80 flex items-center justify-center z-50"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
        >
          <motion.div
            className="bg-cardboard-light border-4 border-marker-line rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl"
            initial={{ scale: 0.8, y: 50 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.8, y: 50 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-3xl font-display text-marker-line text-center mb-6">
              Settings
            </h2>

            <div className="space-y-4">
              {/* Audio Settings */}
              <div className="flex items-center justify-between">
                <span className="text-marker-line font-semibold">Sound Effects</span>
                <Button
                  onClick={toggleAudio}
                  variant={audioEnabled ? 'default' : 'outline'}
                  size="sm"
                  className={audioEnabled ? 'bg-team-one hover:bg-team-one/90' : ''}
                >
                  {audioEnabled ? 'ON' : 'OFF'}
                </Button>
              </div>

              {/* Controls Help */}
              <div className="flex items-center justify-between">
                <span className="text-marker-line font-semibold">Show Controls</span>
                <Button
                  onClick={toggleControls}
                  variant={showControls ? 'default' : 'outline'}
                  size="sm"
                  className={showControls ? 'bg-team-two hover:bg-team-two/90' : ''}
                >
                  {showControls ? 'HIDE' : 'SHOW'}
                </Button>
              </div>

              {/* Controls Display */}
              <AnimatePresence>
                {showControls && (
                  <motion.div
                    className="bg-cardboard-dark/20 border-2 border-marker-line/30 rounded-lg p-4"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3 }}
                  >
                    <div className="text-marker-line space-y-2">
                      <div className="flex justify-between">
                        <span className="text-team-one font-bold">Player 1:</span>
                        <span>WASD Keys</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-team-two font-bold">Player 2:</span>
                        <span>Arrow Keys</span>
                      </div>
                      <hr className="border-marker-line/20" />
                      <div className="text-sm space-y-1">
                        <div>⚡ Speed Boost - Move faster</div>
                        <div>🔥 Kick Boost - Stronger kicks</div>
                        <div>🎯 Size Boost - Coming soon!</div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Game Info */}
              <div className="bg-cardboard-dark/20 border-2 border-marker-line/30 rounded-lg p-4">
                <h3 className="text-marker-line font-bold mb-2">Game Info</h3>
                <div className="text-marker-line text-sm space-y-1">
                  <div>• First to score 3 goals wins</div>
                  <div>• Power-ups spawn every 10 seconds</div>
                  <div>• Power-up effects last 5 seconds</div>
                  <div>• Collision creates particle effects</div>
                </div>
              </div>
            </div>

            <div className="mt-6 text-center">
              <Button
                onClick={handleClose}
                size="lg"
                className="bg-marker-line hover:bg-marker-line/90 text-cardboard-light px-8"
              >
                Close
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};