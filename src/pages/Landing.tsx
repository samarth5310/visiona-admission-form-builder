import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useNavigate } from 'react-router-dom';
import { useTheme } from '@/contexts/ThemeContext';
import {
  BookOpen,
  Users,
  MapPin,
  Phone,
  Mail,
  AlertCircle,
  Globe,
  ArrowRight,
  CheckCircle2,
  Sun,
  Moon,
  GraduationCap,
  Shield,
  QrCode,
  Sparkles,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { fetchPublicAchievers } from "@/utils/r2Storage";

const Landing = () => {
  const navigate = useNavigate();
  const { isDarkMode, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [language, setLanguage] = useState<'en' | 'kn'>('kn');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquirySubmitted, setInquirySubmitted] = useState(false);
  const [inquiry, setInquiry] = useState({
    student_name: '',
    parent_name: '',
    contact_number: '',
    current_class: '4th',
    target_exam: 'Navodaya',
    residency_type: 'non_residential',
    city: '',
    notes: '',
  });

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => clearInterval(intervalId);
  }, []);

  const translations = {
    en: {
      alert: "Announcement",
      alertText: "Vacation Admissions Open for 2026 — Vision Coaching Center Talent Exam 2026 Register Now",
      title: "VISIONA EDUCATION ACADEMY",
      subtitle: "Excellence in Competitive Exam Preparation",
      heroTitle: "Nurturing Future Leaders",
      heroSubtitle:
        "Specialized coaching for 3rd–5th standard competitive exams including Navodaya, Sainik, Morarji, Kittur, RMS, and Alvas entrance tests.",
      registerNow: "Register for talent exam",
      vacationAdmissionTitle: "Admissions for Vacation 2026 Open",
      vacationRegisterNow: "Enroll Your Child Today",
      admissionsBadge: "Admissions Open for Vacation 2026",
      countdownLive: "March 14–25 • Exam is live now",
      countdownEnded: "March 14–25 • Exam window ended",
      statsYearsLabel: "Years of Coaching",
      statsStudentsLabel: "Students Mentored",
      howToJoinTitle: "How to join in 3 simple steps",
      step1: "Step 1",
      step2: "Step 2",
      step3: "Step 3",
      joinRegister: "Complete online registration",
      joinPay: "Pay ₹99 via UPI",
      joinWhatsApp: "Share details on WhatsApp",
      stickyCtaText: "₹99 Talent Exam • Register Now",
      stickyRegister: "Register",
      stickyPay: "Pay ₹99",
      expertCoaching: "Expert coaching",
      expertCoachingDesc:
        "Comprehensive preparation with experienced faculty and proven entrance exam teaching methodologies.",
      smallBatch: "Focused batch size",
      smallBatchDesc:
        "Personalized attention with limited students per batch ensuring disciplined study and doubt clearing.",
      visitAcademy: "Visit Our Academy",
      address: "Address",
      contact: "Contact",
      email: "Email",
      viewOnMap: "View on Google Maps",
      adminLogin: "Admin portal",
      studentLogin: "Student portal",
      successStoriesTitle: "Success Stories",
      successStoriesSubtitle: "Record of successful admissions across prestigious schools and institutions",
      viewAllResults: "View all results",
    },
    kn: {
      alert: "ಪ್ರಕಟಣೆ",
      alertText: "2026ನೇ ಸಾಲಿನ ರಜೆ ತರಗತಿಗಳಿಗೆ ಪ್ರವೇಶಾತಿ ಪ್ರಾರಂಭವಾಗಿದೆ • ವಿಜನ್ ಕೋಚಿಂಗ್ ಸೆಂಟರ್ ಟ್ಯಾಲೆಂಟ್ ಪರೀಕ್ಷೆ – 2026 ಈಗಲೇ ನೋಂದಾಯಿಸಿ",
      title: "ವಿಶನ್ ಎಜುಕೇಶನ್ ಅಕಾಡೆಮಿ",
      subtitle: "ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷಾ ತಯಾರಿಯಲ್ಲಿ ಶ್ರೇಷ್ಠತೆ",
      heroTitle: "ಭವಿಷ್ಯದ ನಾಯಕರನ್ನು ಬೆಳೆಸುವುದು",
      heroSubtitle:
        "ನವೋದಯ, ಸೈನಿಕ್, ಮೊರಾರ್ಜಿ, ಕಿತ್ತೂರು, RMS, ಮತ್ತು ಅಲ್ವಾಸ್ ಪ್ರವೇಶ ಪರೀಕ್ಷೆಗಳು ಸೇರಿದಂತೆ 3-5 ನೇ ತರಗತಿ ಸ್ಪರ್ಧಾತ್ಮಕ ಪರೀಕ್ಷೆಗಳಿಗೆ ವಿಶೇಷ ತರಬೇತಿ.",
      registerNow: "ಈಗ ನೋಂದಾಯಿಸಿ",
      vacationAdmissionTitle: "ಬೇಸಿಗೆ ರಜೆ ತರಗತಿ – 2026\nಪ್ರವೇಶಗಳು ಪ್ರಾರಂಭ",
      vacationRegisterNow: "ಈಗಲೇ ನೋಂದಾಯಿಸಿ",
      admissionsBadge: "ವೇಕೇಶನ್ 2026 ಗೆ ದಾಖಲಾತಿಗಳು ತೆರೆದಿವೆ",
      countdownLive: "ಮಾರ್ಚ್ 14–25 • ಪರೀಕ್ಷೆ ನಡೆಯುತ್ತಿದೆ",
      countdownEnded: "ಮಾರ್ಚ್ 14–25 • ಪರೀಕ್ಷಾ ಅವಧಿ ಮುಕ್ತಾಯ",
      statsYearsLabel: "ವರ್ಷಗಳ ಅನುಭವ",
      statsStudentsLabel: "ವಿದ್ಯಾರ್ಥಿಗಳು",
      howToJoinTitle: "ಸೇರಲು 3 ಸರಳ ಹಂತಗಳು",
      step1: "ಹಂತ 1",
      step2: "ಹಂತ 2",
      step3: "ಹಂತ 3",
      joinRegister: "ನೋಂದಣಿ ಮಾಡಿ",
      joinPay: "₹99 ಪಾವತಿಸಿ",
      joinWhatsApp: "WhatsApp ವಿವರ ಕಳುಹಿಸಿ",
      stickyCtaText: "₹99 ಟ್ಯಾಲೆಂಟ್ ಪರೀಕ್ಷೆ • ಈಗಲೇ ನೋಂದಾಯಿಸಿ",
      stickyRegister: "ನೋಂದಾಯಿಸಿ",
      stickyPay: "₹99 ಪಾವತಿ",
      expertCoaching: "ಪರಿಣಿತ ತರಬೇತಿ",
      expertCoachingDesc:
        "ಅನುಭವಿ ಅಧ್ಯಾಪಕರು ಮತ್ತು ಸಾಬೀತಾದ ಬೋಧನಾ ವಿಧಾನಗಳೊಂದಿಗೆ ಸಮಗ್ರ ತಯಾರಿ.",
      smallBatch: "ಸಣ್ಣ ಬ್ಯಾಚ್ ಗಾತ್ರ",
      smallBatchDesc:
        "ಗುಣಮಟ್ಟದ ಶಿಕ್ಷಣವನ್ನು ಖಚಿತಪಡಿಸುವ ಬ್ಯಾಚ್‌ಗೆ ಸೀಮಿತ ವಿದ್ಯಾರ್ಥಿಗಳೊಂದಿಗೆ ವೈಯಕ್ತಿಕ ಗಮನ.",
      visitAcademy: "ನಮ್ಮ ಅಕಾಡೆಮಿಗೆ ಭೇಟಿ ನೀಡಿ",
      address: "ವಿಳಾಸ",
      contact: "ಸಂಪರ್ಕ",
      email: "ಇಮೇಲ್",
      viewOnMap: "ಗೂಗಲ್ ಮ್ಯಾಪ್‌ನಲ್ಲಿ ವೀಕ್ಷಿಸಿ",
      adminLogin: "ನಿರ್ವಾಹಕ ಲಾಗಿನ್",
      studentLogin: "ವಿದ್ಯಾರ್ಥಿ ಲಾಗಿನ್",
      successStoriesTitle: "ಯಶಸ್ಸಿನ ಕಥೆಗಳು",
      successStoriesSubtitle: "ಪ್ರತಿಷ್ಠಿತ ಶಾಲೆಗಳು ಮತ್ತು ಸಂಸ್ಥೆಗಳಲ್ಲಿ ಯಶಸ್ವಿ ಪ್ರವೇಶಗಳ ದಾಖಲೆ",
      viewAllResults: "ಎಲ್ಲಾ ಫಲಿತಾಂಶಗಳನ್ನು ವೀಕ್ಷಿಸಿ",
    },
  };

  const t = translations[language];

  const handleMapClick = () => {
    window.open('https://maps.app.goo.gl/FGqFsReGQ2KLdiKPA', '_blank');
  };

  const handleRegistrationClick = () => {
    setInquirySubmitted(false);
    setInquiryOpen(true);
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = inquiry.contact_number.replace(/\D/g, '');
    if (!inquiry.student_name.trim() || !inquiry.parent_name.trim() || cleanPhone.length !== 10) {
      toast({
        title: 'Invalid Details',
        description: 'Enter student name, parent name, and a valid 10-digit mobile number.',
        variant: 'destructive',
      });
      return;
    }

    setInquirySubmitting(true);
    try {
      const { error } = await supabase.from('admission_inquiries').insert({
        student_name: inquiry.student_name.trim(),
        parent_name: inquiry.parent_name.trim(),
        contact_number: cleanPhone,
        current_class: inquiry.current_class,
        target_exam: inquiry.target_exam,
        residency_type: inquiry.residency_type,
        city: inquiry.city.trim() || null,
        notes: inquiry.notes.trim() || null,
        status: 'pending',
      });

      if (error) throw error;

      setInquirySubmitted(true);
      toast({
        title: 'Inquiry Submitted',
        description: 'Our academy office will contact you shortly!',
      });
    } catch (err) {
      toast({
        title: 'Submission Failed',
        description: err instanceof Error ? err.message : 'Please try again or contact via WhatsApp.',
        variant: 'destructive',
      });
    } finally {
      setInquirySubmitting(false);
    }
  };

  const handlePayNowClick = () => {
    window.location.href = 'upi://pay?pa=shreedevik1976@okaxis&pn=Visiona%20Coaching&tn=Talent%20Exam%20Fee&am=99&cu=INR';
  };

  const handleWhatsAppClick = (phoneNumber: string) => {
    window.open(`https://wa.me/91${phoneNumber}`, '_blank');
  };

  const handleCallClick = (phoneNumber: string) => {
    window.location.href = `tel:+91${phoneNumber}`;
  };

  const toggleLanguage = () => {
    setLanguage(prev => prev === 'en' ? 'kn' : 'en');
  };

  const { data: dynamicAchievers = [] } = useQuery({
    queryKey: ['public-achievers'],
    queryFn: fetchPublicAchievers,
  });

  const slideshowImages = [
    "/lovable-uploads/a5e775c0-2c26-43b1-8921-be177ed88016.png",
    "/lovable-uploads/9335fc94-811f-47f9-8f36-45eceb0bc7e7.png",
    "/lovable-uploads/105cad00-0e0a-4155-b8b7-2bb9e04c81c7.png",
    "/lovable-uploads/3003146b-96f4-4648-bab3-a8c0203219c6.png"
  ];

  const carouselItems = useMemo(() => {
    const resultModules = import.meta.glob('/src/assets/results-nav/*.{png,jpg,jpeg,PNG,JPG,JPEG}', {
      eager: true,
      import: 'default',
    }) as Record<string, string>;

    const archiveUrls = Object.entries(resultModules)
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      .map(([, url]) => url);

    const dynamicItems = dynamicAchievers
      .filter((a) => Boolean(a.image_url))
      .map((a) => ({
        src: a.image_url,
        title: a.student_name,
        subtitle: [a.exam_name, a.rank_or_score, a.year].filter(Boolean).join(' • '),
      }));

    const studentArchiveItems = archiveUrls.map((src, idx) => ({
      src,
      title: `Achiever #${idx + 1}`,
      subtitle: '',
    }));

    const bannerItems = slideshowImages.map((src) => ({
      src,
      title: '',
      subtitle: '',
    }));

    return [...dynamicItems, ...studentArchiveItems, ...bannerItems];
  }, [dynamicAchievers]);

  const examBadges = ['Navodaya', 'Sainik', 'Morarji', 'Kittur', 'RMS', 'Alvas'];

  const examStartDate = new Date(currentTime.getFullYear(), 2, 14);
  const examEndDate = new Date(currentTime.getFullYear(), 2, 25, 23, 59, 59);
  const countdownText = currentTime >= examStartDate && currentTime <= examEndDate
    ? t.countdownLive
    : currentTime > examEndDate
      ? t.countdownEnded
      : "March 14–25";

  return (
    <div className="min-h-screen bg-surface text-on-surface overflow-x-hidden pb-28 md:pb-0 transition-colors">
      {/* Announcement Strip */}
      <div className="bg-primary-container text-primary-on-container border-b border-outline-variant overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 py-2">
          <div className="flex items-center whitespace-nowrap animate-marquee hover:[animation-play-state:paused] text-xs sm:text-sm font-medium">
            <span className="inline-flex items-center mr-12">
              <AlertCircle className="w-3.5 h-3.5 mr-2 shrink-0" />
              <strong className="mr-2 uppercase tracking-wider text-[11px]">{t.alert}:</strong>
              <span>{t.alertText}</span>
            </span>
            <span className="inline-flex items-center mr-12">
              <AlertCircle className="w-3.5 h-3.5 mr-2 shrink-0" />
              <strong className="mr-2 uppercase tracking-wider text-[11px]">{t.alert}:</strong>
              <span>{t.alertText}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Top Sticky Navbar */}
      <nav className="botanical-surface-header sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="flex items-center justify-between h-16 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/logo.png" alt="Visiona Logo" className="h-10 w-10 shrink-0 object-contain" />
              <div className="min-w-0">
                <span className="font-headline font-bold text-lg text-on-surface truncate block leading-tight">
                  Visiona <span className="text-primary">Education Academy</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleLanguage}
                className="gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-primary" />
                <span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className="h-9 w-9 rounded-full"
              >
                {isDarkMode ? <Sun className="h-4 w-4 text-warning" /> : <Moon className="h-4 w-4 text-on-surface-variant" />}
              </Button>

              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-outline-variant">
                <Button variant="ghost" size="sm" onClick={() => navigate('/student-login')} className="gap-1.5">
                  <GraduationCap className="w-4 h-4 text-primary" />
                  {t.studentLogin}
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate('/login')} className="gap-1.5">
                  <Shield className="w-4 h-4 text-tertiary" />
                  {t.adminLogin}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-container/15 border border-primary/25 text-primary text-xs font-bold">
              <span className="h-2 w-2 rounded-full bg-primary" />
              {t.admissionsBadge}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-secondary-container/20 border border-secondary/30 text-secondary text-xs font-bold font-numeric">
              {countdownText}
            </span>
          </div>

          <h1 className="font-display-lg text-on-surface max-w-4xl mx-auto mb-5 whitespace-pre-line">
            {t.vacationAdmissionTitle}
            <span className="block text-primary mt-2 text-2xl md:text-4xl font-semibold">
              {t.vacationRegisterNow}
            </span>
          </h1>

          <p className="max-w-2xl mx-auto text-base md:text-lg text-on-surface-variant mb-8 leading-relaxed">
            {t.heroSubtitle}
          </p>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 mb-10">
            <Button size="lg" onClick={handleRegistrationClick} className="h-12 px-7 gap-2">
              {t.registerNow}
              <ArrowRight className="w-4 h-4" />
            </Button>
            <Button size="lg" variant="upi" onClick={handlePayNowClick} className="h-12 px-7">
              {t.joinPay}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => navigate('/student-login')}
              className="h-12 px-6 md:hidden"
            >
              {t.studentLogin}
            </Button>
          </div>

          {/* Key Stats */}
          <div className="grid grid-cols-2 gap-4 max-w-xl mx-auto mb-12">
            <Card className="p-5 text-center">
              <p className="font-numeric text-3xl font-bold text-primary">10+</p>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mt-1">
                {t.statsYearsLabel}
              </p>
            </Card>
            <Card className="p-5 text-center">
              <p className="font-numeric text-3xl font-bold text-secondary">1000+</p>
              <p className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mt-1">
                {t.statsStudentsLabel}
              </p>
            </Card>
          </div>

          {/* Talent Exam Editorial Card */}
          <Card className="max-w-4xl mx-auto text-left overflow-hidden mb-10">
            <div className="px-5 py-3.5 bg-surface-container-low dark:bg-surface-container-high border-b border-outline-variant flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-secondary" />
                <span className="font-headline font-bold text-base text-on-surface">
                  ವಿಜನ್ ಕೋಚಿಂಗ್ ಸೆಂಟರ್ ಟ್ಯಾಲೆಂಟ್ ಪರೀಕ್ಷೆ – 2026
                </span>
              </div>
              <span className="font-numeric text-xs font-bold px-2.5 py-0.5 rounded-full bg-secondary-container/20 text-secondary">
                Fee: ₹99
              </span>
            </div>

            <div className="p-5 sm:p-6 grid md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-3 text-sm sm:text-base text-on-surface leading-relaxed">
                <p className="font-bold text-primary">ಆತ್ಮೀಯ ಪಾಲಕರೇ,</p>
                <p className="text-on-surface-variant">
                  ನಿಮ್ಮ ಮಗುವಿನ ಪ್ರತಿಭೆ ಗುರುತಿಸಿ, ಸರಿಯಾದ ಮಾರ್ಗದರ್ಶನದ ಮೂಲಕ ಉಜ್ವಲ ಭವಿಷ್ಯ ನಿರ್ಮಿಸುವುದು ನಮ್ಮ ಹೊಣೆ.
                  ವಿಷನ್ ಕೋಚಿಂಗ್ ಸೆಂಟರ್ ವಿದ್ಯಾಗಿರಿ ಬಾಗಲಕೋಟ ಅವರಿಂದ ಈ ವರ್ಷ{' '}
                  <strong className="text-on-surface">3ನೇ, 4ನೇ ಮತ್ತು 5ನೇ ತರಗತಿ</strong> ಓದುತ್ತಿರುವ ಮಕ್ಕಳಿಗೆ ವಿಶೇಷ ರಿಯಾಯಿತಿಯೊಂದಿಗೆ ದಾಖಲಾತಿಗಳು ಪ್ರಾರಂಭವಾಗಿವೆ.
                </p>
                <p className="font-bold text-secondary">
                  ಮಾರ್ಚ್ 14 ರಿಂದ 25 ರ ವರೆಗೆ ಪ್ರತಿದಿನ ಟ್ಯಾಲೆಂಟ್ ಪರೀಕ್ಷೆ ಮತ್ತು ನಿಮ್ಮ ಮಗುವಿನ ಸಾಮರ್ಥ್ಯವನ್ನು ಗುರುತಿಸುವ ಮಹತ್ವದ ಅವಕಾಶ.
                </p>
                <p className="text-xs text-on-surface-variant">
                  ಪರೀಕ್ಷಾ ಶುಲ್ಕವನ್ನು QR Scanner / UPI ಮೂಲಕ ಪಾವತಿಸಿ, ಪಾವತಿಸಿದ ವಿವರವನ್ನು WhatsApp ಮೂಲಕ ಕಳುಹಿಸಿ.
                </p>

                <div className="flex flex-wrap gap-2 pt-2">
                  <Button size="sm" variant="outline" onClick={() => handleWhatsAppClick('7349420496')} className="font-numeric">
                    WhatsApp: 7349420496
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleWhatsAppClick('8147836151')} className="font-numeric">
                    WhatsApp: 8147836151
                  </Button>
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 p-4 rounded-[12px] border border-outline-variant bg-surface-container-low dark:bg-surface-container-high">
                <img
                  src="/lovable-uploads/payment-qr.jpeg"
                  alt="Payment QR Code"
                  className="w-36 h-36 object-contain rounded-[8px] border border-outline-variant bg-white p-1.5"
                />
                <Button variant="upi" className="w-full" onClick={handlePayNowClick}>
                  {t.joinPay}
                </Button>
              </div>
            </div>
          </Card>

          {/* 3-Step Join Strip */}
          <div className="max-w-4xl mx-auto text-left mb-12">
            <h2 className="font-headline text-xl font-bold text-on-surface mb-4 text-center">
              {t.howToJoinTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { step: t.step1, label: t.joinRegister, action: handleRegistrationClick },
                { step: t.step2, label: t.joinPay, action: handlePayNowClick },
                { step: t.step3, label: t.joinWhatsApp, action: () => handleWhatsAppClick('7349420496') },
              ].map((item, idx) => (
                <Card
                  key={idx}
                  onClick={item.action}
                  className="p-4 cursor-pointer hover:border-primary transition-colors duration-100"
                >
                  <span className="font-numeric text-xs font-bold uppercase tracking-wider text-primary">
                    {item.step}
                  </span>
                  <p className="font-bold text-base text-on-surface mt-1">{item.label}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* Instant QR Registration & Campus Location */}
          <Card className="max-w-4xl mx-auto p-6 sm:p-8 text-left">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                  <QrCode className="w-4 h-4" />
                  <span>Quick Access</span>
                </div>
                <h3 className="font-headline text-2xl font-bold text-on-surface">
                  Start your journey today
                </h3>
                <p className="text-sm text-on-surface-variant">
                  Scan or tap the QR codes to register online or open our Bagalkot academy campus in Google Maps.
                </p>
                <div className="flex flex-wrap gap-2">
                  {examBadges.map((name) => (
                    <span
                      key={name}
                      className="px-3 py-1 rounded-full bg-surface-container-low dark:bg-surface-container-high border border-outline-variant text-xs font-bold text-on-surface"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex justify-center gap-6">
                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleRegistrationClick}
                    className="p-3 bg-white rounded-[12px] border border-outline-variant hover:border-primary transition-colors"
                  >
                    <img
                      src="/lovable-uploads/qr-registration.png.png"
                      alt="Registration QR Code"
                      className="w-32 h-32 sm:w-36 sm:h-36 object-contain"
                    />
                  </button>
                  <p className="text-xs font-bold text-on-surface mt-2">Register now</p>
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => window.open('https://maps.app.goo.gl/HcEsFXUeAfQ1y8Sd6', '_blank')}
                    className="p-3 bg-white rounded-[12px] border border-outline-variant hover:border-primary transition-colors"
                  >
                    <img
                      src="/lovable-uploads/qr-location.png.png"
                      alt="Location QR Code"
                      className="w-32 h-32 sm:w-36 sm:h-36 object-contain"
                    />
                  </button>
                  <p className="text-xs font-bold text-on-surface mt-2">Campus location</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Specialized Coaching Strip */}
      <section className="py-8 border-y border-outline-variant bg-surface-container-low dark:bg-surface-container-low">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6 text-center">
          <p className="text-xs text-on-surface-variant mb-4 uppercase tracking-widest font-bold">
            Specialized coaching for
          </p>
          <div className="flex flex-wrap justify-center gap-6 md:gap-12">
            {examBadges.map((exam) => (
              <div key={exam} className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <span className="font-headline text-lg font-semibold text-on-surface">{exam}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Visiona */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="text-center mb-10">
            <h2 className="font-display-md text-on-surface mb-2">Why choose Visiona?</h2>
            <p className="text-sm sm:text-base text-on-surface-variant max-w-2xl mx-auto">
              Structured mentorship and disciplined preparation for competitive school entrance exams.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {[
              { icon: BookOpen, title: t.expertCoaching, desc: t.expertCoachingDesc },
              { icon: Users, title: t.smallBatch, desc: t.smallBatchDesc },
            ].map((feature, i) => (
              <Card key={i} className="p-6 space-y-3">
                <div className="w-11 h-11 rounded-[10px] bg-primary-container/15 text-primary flex items-center justify-center">
                  <feature.icon className="w-5 h-5" />
                </div>
                <h3 className="font-headline text-xl font-bold text-on-surface">{feature.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{feature.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Success Stories */}
      <section className="py-16 bg-surface-container-low border-t border-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="flex flex-col items-center text-center mb-10 gap-4">
            <div>
              <h2 className="font-display-md text-on-surface mb-2">{t.successStoriesTitle}</h2>
              <p className="text-sm sm:text-base text-on-surface-variant">
                {t.successStoriesSubtitle}
              </p>
            </div>
            <Button onClick={() => navigate('/results')} size="lg" className="gap-2">
              {t.viewAllResults}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>

          <Card className="overflow-hidden p-5 sm:p-6">
            <div
              className="flex w-max gap-5 animate-scroll-fast sm:animate-scroll hover:[animation-play-state:paused]"
              style={{ animationDuration: `${Math.max(24, carouselItems.length * 3)}s` }}
            >
              {[...carouselItems, ...carouselItems].map((item, i) => (
                <div
                  key={`${item.src}-${i}`}
                  onClick={() => navigate('/results')}
                  className="flex-shrink-0 w-44 sm:w-52 h-52 sm:h-60 rounded-[12px] overflow-hidden border border-outline-variant bg-surface-container-lowest p-1.5 relative cursor-pointer group"
                >
                  <img
                    src={item.src}
                    alt={item.title || 'Student Success'}
                    className="w-full h-full object-contain rounded-[8px] group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                  {item.subtitle && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-2.5 text-left">
                      <p className="text-xs font-bold text-white truncate">{item.title}</p>
                      <p className="text-[11px] text-white/80 truncate">{item.subtitle}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-outline-variant bg-surface-container-lowest dark:bg-surface-container-lowest pt-14 pb-10">
        <div className="max-w-7xl mx-auto px-4 md:px-5 lg:px-6">
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <img src="/logo.png" alt="Logo" className="w-10 h-10 object-contain" />
                <span className="font-headline font-bold text-2xl text-on-surface">
                  Visiona <span className="text-primary">Education</span>
                </span>
              </div>
              <p className="text-sm text-on-surface-variant max-w-md leading-relaxed">
                Empowering students to achieve their dreams through quality education, disciplined practice, and dedicated mentorship.
              </p>
            </div>

            <div>
              <h4 className="font-bold text-sm uppercase tracking-wider text-on-surface mb-4">Contact</h4>
              <ul className="space-y-3 text-sm text-on-surface-variant">
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <span>21st Cross Vidyagiri, Bagalkot, Karnataka</span>
                </li>
                <li className="flex items-center gap-2.5 font-numeric">
                  <Phone className="w-4 h-4 text-primary shrink-0" />
                  <span>+91 73494 20496</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-primary shrink-0" />
                  <span>visionaedu16@gmail.com</span>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-sm uppercase tracking-wider text-on-surface mb-4">Portals & Links</h4>
              <ul className="space-y-2.5 text-sm text-on-surface-variant">
                <li>
                  <button type="button" onClick={() => navigate('/student-login')} className="hover:text-primary transition-colors">
                    Student login
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/login')} className="hover:text-primary transition-colors">
                    Admin login
                  </button>
                </li>
                <li>
                  <button type="button" onClick={handleRegistrationClick} className="hover:text-primary transition-colors">
                    Register now
                  </button>
                </li>
                <li>
                  <button type="button" onClick={handleMapClick} className="hover:text-primary transition-colors">
                    Find on Google Maps
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-outline-variant pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-on-surface-variant">
            <p>© 2026 Visiona Education Academy. All rights reserved.</p>
            <div className="flex gap-6">
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="hover:text-on-surface transition-colors">
                    Privacy Policy
                  </button>
                </DialogTrigger>
                <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-2xl max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6 bg-surface-container-lowest dark:bg-surface-container-high border border-outline-variant text-on-surface">
                  <DialogHeader>
                    <DialogTitle className="font-headline text-2xl font-bold text-primary">Privacy Policy</DialogTitle>
                    <DialogDescription className="text-on-surface-variant">
                      Last updated: March 2026
                    </DialogDescription>
                  </DialogHeader>
                  <ScrollArea className="h-[55vh] mt-4 pr-4">
                    <div className="space-y-4 text-sm text-on-surface-variant">
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">1. Information We Collect</h3>
                        <p>We collect information that you provide directly to us, including name, contact details, student grade/school, and fee payment references.</p>
                      </section>
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">2. How We Use Your Information</h3>
                        <p>We process admissions, communicate class and exam schedules, track academic progress, and verify fee payments.</p>
                      </section>
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">3. Data Protection</h3>
                        <p>Data is stored securely and accessed only by authorized academy staff.</p>
                      </section>
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">4. Contact Us</h3>
                        <p>Questions about this policy can be sent to visionaedu16@gmail.com.</p>
                      </section>
                    </div>
                  </ScrollArea>
                </DialogContent>
              </Dialog>

              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="hover:text-on-surface transition-colors">
                    Terms of Service
                  </button>
                </DialogTrigger>
                <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-2xl max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6 bg-surface-container-lowest dark:bg-surface-container-high border border-outline-variant text-on-surface">
                  <DialogHeader>
                    <DialogTitle className="font-headline text-2xl font-bold text-primary">Terms of Service</DialogTitle>
                    <DialogDescription className="text-on-surface-variant">
                      Please read these terms carefully before using our services.
                    </DialogDescription>
                  </DialogHeader>
                  <ScrollArea className="h-[55vh] mt-4 pr-4">
                    <div className="space-y-4 text-sm text-on-surface-variant">
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">1. Acceptance of Terms</h3>
                        <p>By using Visiona Education Academy services, you agree to abide by academy policies.</p>
                      </section>
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">2. Admission & Fees</h3>
                        <p>Admission depends on eligibility and availability. Fees must be paid by specified due dates.</p>
                      </section>
                      <section>
                        <h3 className="text-on-surface font-bold mb-1">3. Intellectual Property</h3>
                        <p>Study materials and assessments are for enrolled students only.</p>
                      </section>
                    </div>
                  </ScrollArea>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Registration / Pay Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-outline-variant bg-surface-container-lowest dark:bg-surface-container px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <p className="text-center text-xs text-on-surface font-bold mb-2">{t.stickyCtaText}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={handleRegistrationClick} className="h-10">
            {t.stickyRegister}
          </Button>
          <Button onClick={handlePayNowClick} variant="upi" className="h-10">
            {t.stickyPay}
          </Button>
        </div>
      </div>

      {/* Mobile Quick Call / WhatsApp Pills */}
      <div className="fixed right-3 bottom-24 z-40 md:hidden flex flex-col gap-1.5">
        <Button
          size="sm"
          onClick={() => handleCallClick('7349420496')}
          className="h-10 px-4 rounded-full text-xs shadow-sheet"
        >
          <Phone className="w-3 h-3" />
          Call
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => handleWhatsAppClick('7349420496')}
          className="h-10 px-4 rounded-full text-xs shadow-sheet"
        >
          WhatsApp
        </Button>
      </div>
      {/* Built-in Admission Inquiry Dialog */}
      <Dialog open={inquiryOpen} onOpenChange={setInquiryOpen}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] sm:max-w-lg max-h-[88svh] overflow-y-auto rounded-[16px] p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-headline text-2xl text-on-surface">
              Admission Inquiry & Registration
            </DialogTitle>
            <DialogDescription>
              Submit your child&apos;s details directly to Visiona Education Academy.
            </DialogDescription>
          </DialogHeader>

          {inquirySubmitted ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto w-12 h-12 rounded-full bg-success-container text-success-on-container flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-headline text-xl font-bold text-on-surface">
                  Thank you, {inquiry.parent_name}!
                </h3>
                <p className="text-sm text-on-surface-variant mt-1">
                  Admission inquiry for <strong>{inquiry.student_name}</strong> has been received. Our office will call <strong>+91 {inquiry.contact_number}</strong> shortly.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                <Button variant="outline" onClick={() => handleWhatsAppClick('7349420496')}>
                  Message on WhatsApp
                </Button>
                <Button onClick={() => setInquiryOpen(false)}>Done</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInquirySubmit} className="space-y-3.5 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="inq-student">Student Name *</Label>
                  <Input
                    id="inq-student"
                    value={inquiry.student_name}
                    onChange={(e) => setInquiry((p) => ({ ...p, student_name: e.target.value }))}
                    placeholder="Enter student name"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inq-parent">Parent / Guardian Name *</Label>
                  <Input
                    id="inq-parent"
                    value={inquiry.parent_name}
                    onChange={(e) => setInquiry((p) => ({ ...p, parent_name: e.target.value }))}
                    placeholder="Enter parent name"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inq-phone">Mobile Number *</Label>
                  <Input
                    id="inq-phone"
                    type="tel"
                    maxLength={10}
                    value={inquiry.contact_number}
                    onChange={(e) =>
                      setInquiry((p) => ({
                        ...p,
                        contact_number: e.target.value.replace(/\D/g, ''),
                      }))
                    }
                    placeholder="10-digit mobile"
                    className="font-numeric"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Current Class *</Label>
                  <Select
                    value={inquiry.current_class}
                    onValueChange={(v) => setInquiry((p) => ({ ...p, current_class: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="3rd">3rd Standard</SelectItem>
                      <SelectItem value="4th">4th Standard</SelectItem>
                      <SelectItem value="5th">5th Standard</SelectItem>
                      <SelectItem value="6th">6th Standard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Target Entrance Exam</Label>
                  <Select
                    value={inquiry.target_exam}
                    onValueChange={(v) => setInquiry((p) => ({ ...p, target_exam: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Navodaya">Navodaya</SelectItem>
                      <SelectItem value="Sainik">Sainik</SelectItem>
                      <SelectItem value="Morarji">Morarji</SelectItem>
                      <SelectItem value="Kittur">Kittur</SelectItem>
                      <SelectItem value="RMS">RMS</SelectItem>
                      <SelectItem value="Alvas">Alvas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Preferred Stay Type</Label>
                  <Select
                    value={inquiry.residency_type}
                    onValueChange={(v) => setInquiry((p) => ({ ...p, residency_type: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="non_residential">Non-Residential (Day)</SelectItem>
                      <SelectItem value="residential">Residential (Hostel)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="inq-city">City / Village</Label>
                <Input
                  id="inq-city"
                  value={inquiry.city}
                  onChange={(e) => setInquiry((p) => ({ ...p, city: e.target.value }))}
                  placeholder="E.g. Vidyagiri, Bagalkot"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInquiryOpen(false)}
                  className="sm:flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={inquirySubmitting} className="sm:flex-1">
                  {inquirySubmitting ? 'Submitting…' : 'Submit Inquiry'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Landing;
