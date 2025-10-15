# Email Templates

This directory contains all email templates for the Qoollege platform, built with [react-email](https://react.email/) following best practices for consistency and maintainability.

## 📁 Structure

```
src/emails/
├── components/           # Reusable email components
│   ├── email-theme.ts   # Shared theme and style constants
│   ├── EmailLayout.tsx  # Standard email wrapper
│   ├── EmailHeader.tsx  # Logo header component
│   ├── EmailButton.tsx  # CTA button component
│   ├── EmailFooter.tsx  # Footer with branding
│   ├── InfoBox.tsx      # Highlighted info boxes
│   ├── BulletList.tsx   # Formatted bullet lists
│   └── index.ts         # Component exports
├── linked-account-login-invitation.tsx
├── linked-account-invitation.tsx
├── password-reset.tsx
└── README.md
```

## 🎨 Design System

All emails follow a consistent design system defined in `components/email-theme.ts`:

### Colors

- **Primary**: `#3b82f6` (blue-500)
- **Text**: `#1f2937` (gray-800)
- **Secondary Text**: `#6b7280` (gray-500)
- **Background**: `#f9fafb` (gray-50)

### Typography

- **Font Family**: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto
- **Heading**: 28px, bold, centered
- **Body Text**: 16px, 24px line height
- **Small Text**: 14px, 20px line height

### Spacing

- **XS**: 8px
- **SM**: 16px
- **MD**: 24px
- **LG**: 32px
- **XL**: 40px

## 🧩 Reusable Components

### EmailLayout

Wrapper component that provides consistent structure for all emails.

```tsx
<EmailLayout preview="Your preview text">{/* Email content */}</EmailLayout>
```

**Props:**

- `children`: ReactNode - Email content
- `preview?`: string - Preview text shown in email clients

### EmailHeader

Displays the Qoollege logo consistently across all emails.

```tsx
<EmailHeader />
// or with custom props
<EmailHeader logoUrl="custom-url" logoWidth={120} logoHeight={36} />
```

**Props:**

- `logoUrl?`: string - Custom logo URL (default: "https://qoollege.com/qoollege.png")
- `logoWidth?`: number - Logo width (default: 150)
- `logoHeight?`: number - Logo height (default: 39)

### EmailButton

Standardized call-to-action button.

```tsx
<EmailButton href="https://example.com">Click Here</EmailButton>
```

**Props:**

- `href`: string - Button link URL
- `children`: ReactNode - Button text
- `fullWidth?`: boolean - Make button full width (default: false)

### EmailFooter

Consistent footer with branding and optional links.

```tsx
<EmailFooter />
// or with custom text
<EmailFooter customText="Custom notice text" includeLink={false} />
```

**Props:**

- `includeLink?`: boolean - Show "Visit Qoollege" link (default: true)
- `customText?`: string - Additional custom text above standard footer

### InfoBox

Highlighted box for important information.

```tsx
<InfoBox title="Important Information">
  <Text>Your content here</Text>
</InfoBox>

// With variant
<InfoBox variant="warning" title="Security Notice">
  <Text>Warning message</Text>
</InfoBox>
```

**Props:**

- `children`: ReactNode - Box content
- `variant?`: 'default' | 'success' | 'warning' | 'error' - Color variant
- `title?`: string - Optional title

### BulletList

Formatted list with custom icons.

```tsx
<BulletList items={["Item 1", "Item 2", "Item 3"]} icon="✓" />
```

**Props:**

- `items`: string[] - List items
- `icon?`: string - Custom bullet icon (default: "•")

## 📝 Creating New Email Templates

Follow this pattern when creating new email templates:

```tsx
import { Heading, Preview, Text } from "@react-email/components";
import {
  EmailLayout,
  EmailHeader,
  EmailButton,
  EmailFooter,
  commonStyles,
} from "./components";

interface YourEmailProps {
  // Define your props
  userName: string;
  actionUrl: string;
}

export const YourEmail = ({ userName, actionUrl }: YourEmailProps) => {
  return (
    <EmailLayout preview="Short preview text">
      <Preview>Short preview text</Preview>

      <EmailHeader />

      <Heading style={commonStyles.h1}>Email Title</Heading>

      <Text style={commonStyles.text}>Hi {userName},</Text>

      <Text style={commonStyles.text}>Your email content goes here.</Text>

      <EmailButton href={actionUrl}>Call to Action</EmailButton>

      <EmailFooter />
    </EmailLayout>
  );
};

export default YourEmail;
```

## ✅ Best Practices

1. **Always use EmailLayout**: Wrap all email content in `<EmailLayout>` for consistency
2. **Include EmailHeader**: Start with `<EmailHeader />` for brand consistency
3. **Use commonStyles**: Import and use `commonStyles` for text, headings, etc.
4. **Include Preview**: Always add a `<Preview>` component for email client previews
5. **Keep it Simple**: Email HTML has limitations; stick to basic layouts
6. **Test Everywhere**: Test emails in multiple email clients (Gmail, Outlook, Apple Mail, etc.)
7. **Inline Styles**: Always use inline styles (handled automatically by react-email)
8. **Accessibility**: Use semantic HTML and provide alt text for images
9. **Mobile First**: Ensure emails look good on mobile devices
10. **CTA Prominence**: Make call-to-action buttons clear and prominent

## 🧪 Testing Emails

You can test emails locally using react-email's development server:

```bash
# If react-email dev server is set up
pnpm email:dev
```

## 📊 Email Client Support

The components are designed to work across major email clients:

- ✅ Gmail (Web, iOS, Android)
- ✅ Outlook (Web, Desktop, Mobile)
- ✅ Apple Mail (macOS, iOS)
- ✅ Yahoo Mail
- ✅ Proton Mail

## 🔄 Updating the Design System

To update the design system (colors, fonts, spacing):

1. Edit `components/email-theme.ts`
2. All emails will automatically inherit the changes
3. Test all email templates after changes

## 📚 Resources

- [react-email Documentation](https://react.email/)
- [Email Client CSS Support](https://www.caniemail.com/)
- [HTML Email Best Practices](https://www.campaignmonitor.com/css/)
