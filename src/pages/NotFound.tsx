import { useLocation, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Compass } from "lucide-react";

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface p-4">
      <Card className="max-w-md w-full p-8 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-[12px] bg-secondary-container/20 text-secondary flex items-center justify-center">
          <Compass className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <p className="font-numeric text-4xl font-bold text-primary">404</p>
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            Page not found
          </h1>
          <p className="text-sm text-on-surface-variant">
            The page you requested could not be found or may have moved.
          </p>
        </div>
        <Button onClick={() => navigate('/')} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Return to home
        </Button>
      </Card>
    </div>
  );
};

export default NotFound;
