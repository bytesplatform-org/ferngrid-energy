import { CONTACT } from "@/lib/content";

/** Field limits, shared by the form (maxLength) and the server (validation). */
export const LIMITS = {
  firstName: 100,
  lastName: 100,
  email: 254,
  phone: 40,
  business: 200,
  message: 5000,
} as const;

export type EnquiryInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  business: string;
  interests: string[];
  message: string;
};

export type FieldErrors = Partial<Record<keyof EnquiryInput, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates a contact-form submission. Interests must be options the form
 * actually offers (from the Forms page; the built-in list by default).
 */
export function validateEnquiry(input: EnquiryInput, interestOptions: readonly string[] = CONTACT.form.interests): FieldErrors {
  const errors: FieldErrors = {};
  const tooLong = (k: keyof typeof LIMITS) => input[k].length > LIMITS[k];

  if (!input.firstName) errors.firstName = "Please enter your first name.";
  else if (tooLong("firstName")) errors.firstName = `Please keep this under ${LIMITS.firstName} characters.`;
  if (!input.lastName) errors.lastName = "Please enter your last name.";
  else if (tooLong("lastName")) errors.lastName = `Please keep this under ${LIMITS.lastName} characters.`;
  if (!input.email) errors.email = "Please enter your email.";
  else if (tooLong("email") || !EMAIL.test(input.email)) errors.email = "Please enter a valid email.";
  if (tooLong("phone")) errors.phone = `Please keep this under ${LIMITS.phone} characters.`;
  else if (input.phone && !/^[+()\d\s.\-x]+$/i.test(input.phone)) errors.phone = "Please enter a valid phone number.";
  if (tooLong("business")) errors.business = `Please keep this under ${LIMITS.business} characters.`;
  if (tooLong("message")) errors.message = `Please keep your message under ${LIMITS.message} characters.`;

  const options = interestOptions;
  if (input.interests.length === 0) errors.interests = "Please choose at least one option.";
  else if (input.interests.some((i) => !options.includes(i))) errors.interests = "Please choose from the options shown.";

  return errors;
}
