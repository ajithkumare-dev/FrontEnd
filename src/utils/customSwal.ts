import Swal from "sweetalert2";

export const CustomSwal = Swal.mixin({
  customClass: {
    popup: "my-swal-popup",
    title: "my-swal-title",
    htmlContainer: "my-swal-text",
    confirmButton: "my-confirm-button",
    cancelButton: "my-cancel-button",
  },
  buttonsStyling: false,
});

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.(com|in|edu)$/i;
  return emailRegex.test(email);
};

export const isValidMobile = (mobile: string): boolean => {
  return /^\d{10}$/.test(mobile);
};

export const maskEmail = (email: string): string => {
  const [name, domain] = email.split("@");
  const maskedName = name[0] + "***";
  const domainParts = domain.split(".");
  const maskedDomain = domainParts[0][0] + "***." + domainParts[1];
  return `${maskedName}@${maskedDomain}`;
};

export const maskMobile = (mobile: string): string => {
  return "*****" + mobile.slice(-5);
};

export const showOtpPrompt = async (mobile?: string, email?: string) => {
  const label = () => {
    if (mobile) return `OTP sent to ${maskMobile(mobile)}`;
    if (email) return `OTP sent to ${maskEmail(email)}`;
    return `OTP sent`;
  };

  const { value: enteredOTP } = await CustomSwal.fire({
    title: "Enter OTP",
    input: "text",
    inputLabel: label(),
    inputPlaceholder: "Enter your OTP",
    showCancelButton: true,
    confirmButtonText: "Verify OTP",
  });

  return enteredOTP;
};

export const handleTagChange = async (
  name: string,
  value: string,
  formData: any,
  setFormData: (val: any) => void,
  prevTagValue: string,
  setPrevTag: (val: string) => void,
  clearFields: Record<string, any>,
  tagLabel?: string,
): Promise<boolean> => {
  if (value === "N") {
    const { isConfirmed } = await CustomSwal.fire({
      title: "Are you sure?",
      text: `You selected 'No' for ${tagLabel || name.toUpperCase()} option, so existing related field values will be cleared?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ok",
      cancelButtonText: "Cancel",
    });

    if (isConfirmed) {
      setFormData({ ...formData, [name]: "N", ...clearFields });
      setPrevTag("N");
    } else {
      setFormData({ ...formData, [name]: prevTagValue });
    }
    return true;
  }
  return false;
};
