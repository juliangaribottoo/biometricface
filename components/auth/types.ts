export interface AuthFormSharedProps {
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  serverError: string | null;
  setServerError: (v: string | null) => void;
  isSubmitting: boolean;
  setIsSubmitting: (v: boolean) => void;
  onSuccess: () => void;
}
