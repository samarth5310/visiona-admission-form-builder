import { useState } from 'react';
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { ChevronLeft, ChevronRight, ClipboardList } from 'lucide-react';
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import PDFPreview from "@/components/PDFPreview";
import { prepareDocumentFile, MAX_DOCUMENT_IMAGE_BYTES } from "@/utils/imageCompression";
import { uploadDocumentToStorage } from "@/utils/r2Storage";

const MAX_PHOTO_BYTES = MAX_DOCUMENT_IMAGE_BYTES;

const formSchema = z.object({
  admissionNumber: z.string().optional(),
  admissionType: z.string().optional(),
  fullName: z.string().min(2, {
    message: "Full Name must be at least 2 characters.",
  }),
  dateOfBirth: z.string().min(1, {
    message: "A date of birth is required.",
  }),
  gender: z.string().optional(),
  class: z.string().optional(),
  currentSchool: z.string().optional(),
  aadhaarNumber: z.string().min(12, {
    message: "Aadhaar number must be exactly 12 digits.",
  }).max(12, {
    message: "Aadhaar number must be exactly 12 digits.",
  }).regex(/^\d{12}$/, {
    message: "Aadhaar number must contain only 12 digits.",
  }),
  fatherName: z.string().optional(),
  motherName: z.string().optional(),
  fatherOccupation: z.string().optional(),
  motherOccupation: z.string().optional(),
  contactNumber: z.string().optional(),
  email: z.string().email({
    message: "Please enter a valid email.",
  }),
  satsNumber: z.string().optional(),
  streetAddress: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pinCode: z.string().optional(),
  landmark: z.string().optional(),
  lastYearPercentage: z.string().optional(),
  category: z.string().optional(),
  subjectsWeakIn: z.string().optional(),
  examsPreparingFor: z.array(z.string()).optional(),
  paymentMode: z.string().optional(),
  transactionId: z.string().optional(),
  amountPaid: z.string().optional(),
  place: z.string().optional(),
  declarationDate: z.string().min(1, {
    message: "A declaration date is required.",
  }),
  studentPhoto: z.instanceof(File).optional().refine((file) => {
    if (!file) return true;
    return file.size <= MAX_PHOTO_BYTES * 2;
  }, "Student photo must be less than 300KB"),
})

const Admission = () => {
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      dateOfBirth: new Date().toISOString().split('T')[0],
      gender: "",
      class: "",
      currentSchool: "",
      aadhaarNumber: "",
      fatherName: "",
      motherName: "",
      fatherOccupation: "",
      motherOccupation: "",
      contactNumber: "",
      email: "",
      satsNumber: "",
      streetAddress: "",
      city: "",
      state: "Karnataka",
      pinCode: "",
      landmark: "",
      lastYearPercentage: "",
      category: "",
      subjectsWeakIn: "",
      examsPreparingFor: [],
      paymentMode: "",
      transactionId: "",
      amountPaid: "",
      place: "",
      declarationDate: new Date().toISOString().split('T')[0],
    },
  })

  const handlePhotoChange = async (
    rawFile: File,
    onValid: (file: File) => void,
    resetInput: () => void
  ) => {
    try {
      const { file, compressed } = await prepareDocumentFile(rawFile, MAX_PHOTO_BYTES);
      onValid(file);
      if (compressed) {
        toast({
          title: "Photo Optimized",
          description: `Compressed photo to ${Math.round(file.size / 1024)}KB.`,
        });
      }
    } catch (err) {
      resetInput();
      toast({
        title: "Photo Rejected",
        description: err instanceof Error ? err.message : "Could not process photo.",
        variant: "destructive",
      });
    }
  };

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {


      const applicationData = {
        admission_number: values.admissionNumber || '',
        admission_type: values.admissionType || '',
        full_name: values.fullName,
        date_of_birth: values.dateOfBirth,
        gender: values.gender || '',
        class: values.class || '',
        current_school: values.currentSchool || '',
        aadhaar_number: values.aadhaarNumber,
        father_name: values.fatherName || '',
        mother_name: values.motherName || '',
        father_occupation: values.fatherOccupation || '',
        mother_occupation: values.motherOccupation || '',
        contact_number: values.contactNumber || '',
        email: values.email,
        sats_number: values.satsNumber || '',
        street_address: values.streetAddress || '',
        city: values.city || '',
        state: values.state || '',
        pin_code: values.pinCode || '',
        landmark: values.landmark || null,
        last_year_percentage: parseFloat(values.lastYearPercentage || '0'),
        category: values.category || '',
        subjects_weak_in: values.subjectsWeakIn || null,
        exams_preparing_for: values.examsPreparingFor || [],
        payment_mode: values.paymentMode || '',
        transaction_id: values.transactionId || '',
        amount_paid: parseFloat(values.amountPaid || '0'),
        place: values.place || '',
        declaration_date: values.declarationDate,
      };

      const { data: application, error: applicationError } = await supabase
        .from('applications')
        .insert([applicationData])
        .select()
        .single();

      if (applicationError) {
        throw new Error(`Failed to save application: ${applicationError.message}`);
      }

      if (values.studentPhoto && values.studentPhoto instanceof File) {
        const fileName = `${application.id}/student_photo_${Date.now()}_${values.studentPhoto.name}`;
        const uploadResult = await uploadDocumentToStorage(
          fileName,
          values.studentPhoto,
          values.studentPhoto.type || 'image/jpeg'
        );

        const { error: docError } = await supabase
          .from('application_documents')
          .insert({
            application_id: application.id,
            document_type: 'student_photo',
            file_name: values.studentPhoto.name,
            file_path: uploadResult.filePath
          });

        if (docError) {
          throw new Error(`Failed to save document record for student photo: ${docError.message}`);
        }
      }

      toast({
        title: "Success!",
        description: `Application submitted successfully!`,
      });

      form.reset();
    } catch (error) {
      console.error('Submission error:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit application. Please try again.",
        variant: "destructive",
      });
    }
  }

  const createSafeObjectURL = (file: any) => {
    if (file && file instanceof File && file.size > 0) {
      try {
        return URL.createObjectURL(file);
      } catch (error) {
        console.error('Error creating object URL:', error);
        return null;
      }
    }
    return null;
  };

  const examOptions = [
    { id: "navodaya", label: "Navodaya" },
    { id: "sainik", label: "Sainik" },
    { id: "morarji", label: "Morarji" },
    { id: "kittur", label: "Kittur" },
    { id: "alvas", label: "Alvas" },
  ];

  const isSubmitting = form.formState.isSubmitting;

  // Mobile step wizard - only for mobile view
  const [currentStep, setCurrentStep] = useState(1);
  const totalSteps = 6;

  const stepTitles = [
    "Admission Details",
    "Student Info",
    "Parent/Guardian",
    "Address",
    "Academic Info",
    "Payment & Submit"
  ];

  const nextStep = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="space-y-5 animate-in">
      <div className="flex items-center gap-4 rounded-[12px] px-5 py-4 border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
        <div className="p-3 rounded-[10px] bg-tertiary-container/15 text-tertiary">
          <ClipboardList className="h-6 w-6" />
        </div>
        <div>
          <h1 className="font-headline text-2xl sm:text-3xl font-bold text-on-surface">New Admission</h1>
          <p className="text-sm text-on-surface-variant">Enter student details for new admission</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto space-y-6">

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">

              {/* Mobile Step Indicator - Only visible on mobile */}
              <div className="sm:hidden">
                <div className="p-4 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-on-surface-variant">
                      Step {currentStep} of {totalSteps}
                    </span>
                    <span className="text-sm font-semibold text-primary">
                      {stepTitles[currentStep - 1]}
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="h-2 rounded-full bg-surface-container-high">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                    />
                  </div>
                  {/* Step dots */}
                  <div className="flex justify-between mt-2">
                    {Array.from({ length: totalSteps }, (_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCurrentStep(i + 1)}
                        className={`w-6 h-6 rounded-full text-xs font-medium transition-all ${i + 1 === currentStep
                          ? 'bg-primary text-primary-foreground'
                          : i + 1 < currentStep
                            ? 'bg-primary-container/30 text-primary'
                            : 'bg-surface-container-high text-on-surface-variant'
                          }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 1: Admission Details & Photo */}
              <div className={`sm:block ${currentStep === 1 ? 'block' : 'hidden sm:block'}`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Admission Details
                  </h3>
                  <div className="flex flex-col lg:flex-row gap-6">
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="admissionNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admission Number</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter admission number" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="admissionType"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admission Type</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select admission type" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="residential">Residential</SelectItem>
                                <SelectItem value="local">Local</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="studentPhoto"
                        render={({ field }) => (
                          <FormItem className="sm:col-span-2">
                            <FormLabel>Student Photo</FormLabel>
                            <FormControl>
                              <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const inputEl = e.currentTarget;
                                  if (e.target.files && e.target.files[0]) {
                                    void handlePhotoChange(
                                      e.target.files[0],
                                      (compressedFile) => field.onChange(compressedFile),
                                      () => { inputEl.value = ''; }
                                    );
                                  }
                                }}
                              />
                            </FormControl>
                            <FormDescription>
                              Large photos are auto-compressed for upload
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Student Photo Display Box */}
                    <div className="flex-shrink-0 self-center lg:self-start">
                      <div className="w-24 h-24 border-2 border-outline-variant bg-surface-container-low rounded-xl flex items-center justify-center overflow-hidden mx-auto lg:mx-0">
                        {form.watch('studentPhoto') && createSafeObjectURL(form.watch('studentPhoto')) ? (
                          <img
                            src={createSafeObjectURL(form.watch('studentPhoto'))}
                            alt="Student"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-xs text-center p-1 text-on-surface-variant">
                            Student Photo
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                {/* Mobile Navigation for Step 1 */}
                <div className="sm:hidden flex justify-end mt-4">
                  <Button type="button" onClick={nextStep}>
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Step 2: Student Information */}
              <div className={`sm:block ${currentStep === 2 ? 'block' : 'hidden sm:block'}`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Student Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter full name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="dateOfBirth"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Date of Birth</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="gender"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gender</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select gender" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="class"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Class</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select class" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="3rd">3rd Standard</SelectItem>
                              <SelectItem value="4th">4th Standard</SelectItem>
                              <SelectItem value="5th">5th Standard</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="currentSchool"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Current School</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter current school" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="aadhaarNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Aadhaar Number *</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter 12-digit Aadhaar number" {...field} maxLength={12} className="font-numeric" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                {/* Mobile Navigation for Step 2 */}
                <div className="sm:hidden flex justify-between mt-4">
                  <Button type="button" onClick={prevStep} variant="outline">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  <Button type="button" onClick={nextStep}>
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Step 3: Parent/Guardian Information */}
              <div className={`sm:block ${currentStep === 3 ? 'block' : 'hidden sm:block'}`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Parent/Guardian Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="fatherName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Father's Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter father's name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="motherName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mother's Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter mother's name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="fatherOccupation"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Father's Occupation</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter father's occupation" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="motherOccupation"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mother's Occupation</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter mother's occupation" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="contactNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Contact Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter contact number" {...field} className="font-numeric" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="satsNumber"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>SATS Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter SATS number" {...field} className="font-numeric" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                {/* Mobile Navigation for Step 3 */}
                <div className="sm:hidden flex justify-between mt-4">
                  <Button type="button" onClick={prevStep} variant="outline">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  <Button type="button" onClick={nextStep}>
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Step 4: Address */}
              <div className={`sm:block ${currentStep === 4 ? 'block' : 'hidden sm:block'}`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Address
                  </h3>
                  <div className="grid grid-cols-1 gap-4">
                    <FormField
                      control={form.control}
                      name="streetAddress"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Street Address</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter street address" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <FormField
                        control={form.control}
                        name="city"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>City</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter city" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="state"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>State</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select state" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="Karnataka">Karnataka</SelectItem>
                                <SelectItem value="Andhra Pradesh">Andhra Pradesh</SelectItem>
                                <SelectItem value="Tamil Nadu">Tamil Nadu</SelectItem>
                                <SelectItem value="Kerala">Kerala</SelectItem>
                                <SelectItem value="Telangana">Telangana</SelectItem>
                                <SelectItem value="Maharashtra">Maharashtra</SelectItem>
                                <SelectItem value="Goa">Goa</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="pinCode"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>PIN Code</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter PIN code" {...field} className="font-numeric" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={form.control}
                      name="landmark"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Landmark (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter landmark" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                {/* Mobile Navigation for Step 4 */}
                <div className="sm:hidden flex justify-between mt-4">
                  <Button type="button" onClick={prevStep} variant="outline">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  <Button type="button" onClick={nextStep}>
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Step 5: Academic Information */}
              <div className={`sm:block ${currentStep === 5 ? 'block' : 'hidden sm:block'}`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Academic Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="lastYearPercentage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Last Year Percentage</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter percentage" {...field} className="font-numeric" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select category" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="general">General</SelectItem>
                              <SelectItem value="obc">OBC</SelectItem>
                              <SelectItem value="sc">SC</SelectItem>
                              <SelectItem value="st">ST</SelectItem>
                              <SelectItem value="ews">EWS</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="subjectsWeakIn"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Subjects Weak In</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter subjects" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="examsPreparingFor"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Exams Preparing For</FormLabel>
                          <FormDescription>
                            Select all exams you are preparing for
                          </FormDescription>
                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                            {examOptions.map((exam) => (
                              <div key={exam.id} className="flex items-center space-x-2">
                                <Checkbox
                                  id={exam.id}
                                  checked={field.value?.includes(exam.id)}
                                  onCheckedChange={(checked) => {
                                    const currentValue = field.value || [];
                                    if (checked) {
                                      field.onChange([...currentValue, exam.id]);
                                    } else {
                                      field.onChange(currentValue.filter((value) => value !== exam.id));
                                    }
                                  }}
                                />
                                <label htmlFor={exam.id} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-on-surface">
                                  {exam.label}
                                </label>
                              </div>
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                {/* Mobile Navigation for Step 5 */}
                <div className="sm:hidden flex justify-between mt-4">
                  <Button type="button" onClick={prevStep} variant="outline">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                  <Button type="button" onClick={nextStep}>
                    Next <ChevronRight className="ml-1 h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Step 6: Fee Payment Details & Submit */}
              <div className={`sm:block ${currentStep === 6 ? 'block' : 'hidden sm:block'} space-y-6`}>
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Fee Payment Details
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="paymentMode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Mode</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter payment mode" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="transactionId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Transaction ID</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter transaction ID" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="amountPaid"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount Paid</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter amount paid" {...field} className="font-numeric" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Declarations */}
                <div className="p-6 rounded-xl border border-outline-variant bg-surface-container-lowest dark:bg-surface-container shadow-tactile">
                  <h3 className="text-xl font-headline font-semibold mb-4 border-b border-outline-variant pb-2 text-on-surface">
                    Declarations
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="place"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Place</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter place" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="declarationDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Declaration Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Mobile Previous Button for Step 6 */}
                <div className="sm:hidden flex justify-start mb-4">
                  <Button type="button" onClick={prevStep} variant="outline">
                    <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                  </Button>
                </div>

                {/* Submit Button */}
                <div className="flex flex-col sm:flex-row justify-center gap-4 pb-8">
                  <PDFPreview formData={form.getValues()} />
                  <Button
                    type="submit"
                    size="lg"
                    className="px-8 py-3 text-base font-semibold w-full sm:w-auto"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? "Submitting..." : "Submit Application"}
                  </Button>
                </div>
              </div>

            </form>
          </Form>
        </div>
    </div>
  );
};

export default Admission;
