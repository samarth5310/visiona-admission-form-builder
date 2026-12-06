import { useNavigate } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { ArrowLeft, Trophy, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';

const Results = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const imageModules = import.meta.glob('/src/assets/results-nav/*.{png,jpg,jpeg,PNG,JPG,JPEG}', {
    eager: true,
    import: 'default',
  }) as Record<string, string>;

  const studentImages = Object.entries(imageModules)
    .sort(([leftPath], [rightPath]) =>
      leftPath.localeCompare(rightPath, undefined, { numeric: true, sensitivity: 'base' })
    )
    .map(([, imageUrl]) => imageUrl);

  return (
    <div className="min-h-screen bg-surface text-on-surface transition-colors">
      {/* Header */}
      <header className="botanical-surface-header sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="flex items-center justify-between h-16">
            <Button
              variant="ghost"
              onClick={() => navigate('/')}
              className="gap-2 text-on-surface-variant hover:text-on-surface"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to home
            </Button>

            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="h-9 w-9 rounded-full"
              >
                {isDarkMode ? <Sun className="h-4 w-4 text-warning" /> : <Moon className="h-4 w-4 text-on-surface-variant" />}
              </Button>
              <div className="flex items-center gap-2.5">
                <img src="/logo.png" alt="Visiona Logo" className="h-9 w-9 shrink-0 object-contain" />
                <span className="font-headline font-bold text-lg text-on-surface hidden sm:block">
                  Visiona <span className="text-primary">Results</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-secondary-container/20 border border-secondary/30 text-secondary text-xs font-bold uppercase tracking-wider mb-6">
            <Trophy className="w-3.5 h-3.5" />
            ಯಶಸ್ಸಿನ ಕಥೆಗಳು • Hall of Achievers
          </div>

          <h1 className="font-display-md md:font-display-lg text-on-surface mb-5 max-w-4xl mx-auto">
            ನಮ್ಮ ಸಂಸ್ಥೆಯಿಂದ ಸೈನಿಕ, ಆದರ್ಶ, ಮೋರಾರ್ಜಿ ಹಾಗೂ{' '}
            <span className="text-primary">
              ಇನ್ನಿತರ ವಸತಿ ಶಾಲೆಗಳಿಗೆ ಆಯ್ಕೆಯಾದ ನಮ್ಮ ಹೆಮ್ಮೆಯ ವಿದ್ಯಾರ್ಥಿಗಳು
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base text-on-surface-variant">
            Our students have achieved remarkable success in prestigious residential and entrance examinations.
          </p>
        </div>
      </section>

      {/* Individual Student Gallery */}
      <section className="pb-20">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-6 mb-6 border-b border-outline-variant">
            <div>
              <h2 className="font-headline text-2xl md:text-3xl font-bold text-on-surface">
                ಯಶಸ್ವಿ ವಿದ್ಯಾರ್ಥಿಗಳು
              </h2>
              <p className="text-sm text-on-surface-variant">
                ನಮ್ಮ ಯಶಸ್ವಿ ವಿದ್ಯಾರ್ಥಿಗಳ ಚಿತ್ರಗಳು
              </p>
            </div>
            <span className="font-numeric text-xs font-semibold text-primary bg-primary-container/15 px-3 py-1 rounded-full w-fit">
              {studentImages.length} Achievers
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 md:gap-4">
            {studentImages.map((imageUrl, index) => (
              <div
                key={index}
                className="rounded-[12px] overflow-hidden border border-outline-variant hover:border-primary transition-colors duration-100 bg-surface-container-lowest p-1.5 shadow-tactile"
              >
                <img
                  src={imageUrl}
                  alt={`Student achiever ${index + 1}`}
                  className="w-full h-24 sm:h-32 md:h-40 lg:h-44 object-contain rounded-[8px]"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Results;
