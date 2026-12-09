import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ArrowLeft, Trophy, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';
import { fetchPublicAchievers, DynamicAchiever } from '@/utils/r2Storage';

const EXAM_FILTERS = ['All', 'Navodaya', 'Sainik', 'Morarji', 'Kittur', 'RMS', 'Alvas'] as const;

const Results = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const [selectedExam, setSelectedExam] = useState<string>('All');
  const [lightboxItem, setLightboxItem] = useState<{
    src: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const { data: dynamicAchievers = [] } = useQuery({
    queryKey: ['public-achievers'],
    queryFn: fetchPublicAchievers,
  });

  const imageModules = import.meta.glob('/src/assets/results-nav/*.{png,jpg,jpeg,PNG,JPG,JPEG}', {
    eager: true,
    import: 'default',
  }) as Record<string, string>;

  const archiveImages = Object.entries(imageModules)
    .sort(([leftPath], [rightPath]) =>
      leftPath.localeCompare(rightPath, undefined, { numeric: true, sensitivity: 'base' })
    )
    .map(([, imageUrl]) => imageUrl);

  const filteredDynamic: DynamicAchiever[] = dynamicAchievers.filter(
    (a) => selectedExam === 'All' || a.exam_name.toLowerCase() === selectedExam.toLowerCase()
  );

  const totalCount = dynamicAchievers.length + archiveImages.length;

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
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary-container/20 border border-secondary/30 text-secondary text-xs font-bold mb-6">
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

      {/* Dynamic R2 Achievers Section (when published) */}
      {dynamicAchievers.length > 0 && (
        <section className="pb-14">
          <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 mb-6 border-b border-outline-variant">
              <div>
                <h2 className="font-headline text-2xl font-bold text-on-surface">
                  Recent Selections
                </h2>
                <p className="text-sm text-on-surface-variant">
                  Filter achievers by competitive entrance exam
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXAM_FILTERS.map((exam) => (
                  <Button
                    key={exam}
                    size="sm"
                    variant={selectedExam === exam ? 'default' : 'outline'}
                    onClick={() => setSelectedExam(exam)}
                    className="h-8 text-xs"
                  >
                    {exam}
                  </Button>
                ))}
              </div>
            </div>

            {filteredDynamic.length === 0 ? (
              <p className="text-center py-8 text-sm text-on-surface-variant">
                No selections uploaded for {selectedExam} yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {filteredDynamic.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() =>
                      setLightboxItem({
                        src: item.image_url,
                        title: item.student_name,
                        subtitle: `${item.exam_name}${item.rank_or_score ? ` · ${item.rank_or_score}` : ''}${item.year ? ` (${item.year})` : ''}`,
                      })
                    }
                    className="text-left rounded-[12px] overflow-hidden border border-outline-variant hover:border-primary transition-colors bg-surface-container-lowest dark:bg-surface-container shadow-tactile"
                  >
                    <img
                      src={item.image_url}
                      alt={item.student_name}
                      className="w-full h-36 sm:h-44 object-cover"
                      loading="lazy"
                    />
                    <div className="p-3 space-y-1">
                      <p className="font-bold text-sm text-on-surface truncate">
                        {item.student_name}
                      </p>
                      <div className="flex items-center justify-between gap-1">
                        <Badge variant="success" className="text-[10px]">
                          {item.exam_name}
                        </Badge>
                        {item.year && (
                          <span className="text-[11px] font-numeric text-on-surface-variant">
                            {item.year}
                          </span>
                        )}
                      </div>
                      {item.rank_or_score && (
                        <p className="text-[11px] text-on-surface-variant truncate">
                          {item.rank_or_score}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Achievers Archive Gallery */}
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
              {totalCount} Achievers
            </span>
          </div>

          <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3 md:gap-4">
            {archiveImages.map((imageUrl, index) => (
              <button
                type="button"
                key={index}
                onClick={() =>
                  setLightboxItem({
                    src: imageUrl,
                    title: `Visiona Achiever #${index + 1}`,
                  })
                }
                className="rounded-[12px] overflow-hidden border border-outline-variant hover:border-primary transition-colors duration-100 bg-surface-container-lowest p-1.5 shadow-tactile"
              >
                <img
                  src={imageUrl}
                  alt={`Student achiever ${index + 1}`}
                  className="w-full h-24 sm:h-32 md:h-40 lg:h-44 object-contain rounded-[8px]"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      <Dialog open={!!lightboxItem} onOpenChange={(open) => !open && setLightboxItem(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-xl max-h-[88svh] overflow-y-auto rounded-[16px] p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>{lightboxItem?.title}</DialogTitle>
            {lightboxItem?.subtitle && (
              <DialogDescription>{lightboxItem.subtitle}</DialogDescription>
            )}
          </DialogHeader>
          {lightboxItem && (
            <img
              src={lightboxItem.src}
              alt={lightboxItem.title}
              className="w-full max-h-[68svh] object-contain rounded-xl border border-outline-variant bg-surface-container-low"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Results;
