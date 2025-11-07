/**
 * CIP (Classification of Instructional Programs) code utilities
 * 
 * CIP codes follow the format: XX.XXXX (two digits, a dot, then four digits)
 * Example: 12.3456
 */

/**
 * Validates a CIP code format
 * @param code - The CIP code to validate (string, number, or null)
 * @returns true if the code is valid or empty (optional field), false otherwise
 */
export const validateCipCode = (code: string | number | null): boolean => {
    if (!code) return true; // Empty is valid (optional field)
    
    // Convert to string
    const cipCodeString = code.toString();
    
    // Must have exactly one dot
    if (!cipCodeString.includes('.')) {
      return false; // Must have a dot
    }
    
    // Split by dot and check exact format
    const parts = cipCodeString.split('.');
    if (parts.length !== 2) return false;
    
    // Check exact format: exactly 2 digits before dot, exactly 4 digits after dot
    const cipCodeRegex = /^\d{2}\.\d{4}$/;
    return cipCodeRegex.test(cipCodeString);
  };
  
  /**
   * Formats user input for CIP code input field
   * - Removes non-digit and non-dot characters
   * - Ensures only one dot
   * - Limits to 2 digits before dot and 4 digits after dot
   * - Limits total length to 7 characters (XX.XXXX)
   * 
   * @param input - The raw input string from the user
   * @returns The formatted CIP code string
   */
  export const formatCipCodeInput = (input: string): string => {
    // Remove all characters except digits and dots
    let formatted = input.replace(/[^\d.]/g, '');
    
    // Find the first dot
    const dotIndex = formatted.indexOf('.');
    
    if (dotIndex !== -1) {
      // If there's a dot, keep only the first one and remove any additional dots
      const beforeDot = formatted.substring(0, dotIndex);
      const afterDot = formatted.substring(dotIndex + 1).replace(/\./g, '');
      
      // Limit to 2 digits before dot and 4 digits after dot
      const beforeDotLimited = beforeDot.substring(0, 2);
      const afterDotLimited = afterDot.substring(0, 4);
      
      formatted = beforeDotLimited + '.' + afterDotLimited;
    } else {
      // No dot yet, limit to 2 digits (before dot)
      formatted = formatted.substring(0, 2);
    }
    
    // Ensure total length doesn't exceed 7 characters (XX.XXXX)
    return formatted.substring(0, 7);
  };
  
  /**
   * Formats a CIP code value to proper string format (XX.XXXX)
   * Used for displaying CIP codes in a consistent format
   * 
   * @param value - The CIP code value (string, number, or null)
   * @returns Formatted CIP code string, or empty string if invalid
   */
  export const formatCipCode = (value: string | number | null): string => {
    if (!value) return "";
    
    const cipCodeString = value.toString();
    if (!cipCodeString.includes('.')) return "";
    
    const parts = cipCodeString.split('.');
    if (parts.length !== 2) return "";
    
    // Pad before dot to 2 digits, pad after dot to 4 digits
    const beforeDot = parts[0].padStart(2, '0').slice(0, 2);
    const afterDot = parts[1].padEnd(4, '0').slice(0, 4);
    
    return `${beforeDot}.${afterDot}`;
  };
  
  /**
   * Checks if a CIP code input has a complete format (ready for validation)
   * @param input - The CIP code input string
   * @returns true if the format appears complete (XX.XXXX), false otherwise
   */
  export const hasCompleteCipFormat = (input: string): boolean => {
    const parts = input.split('.');
    return parts.length === 2 && 
      parts[0].length === 2 && 
      parts[1].length === 4;
  };
  
  /**
   * Gets the standard error message for invalid CIP codes
   * @returns The error message string
   */
  export const getCipCodeErrorMessage = (): string => {
    return "CIP code should be in the format: two digits, a dot, then four digits (e.g., 12.3456)";
  };
  
  