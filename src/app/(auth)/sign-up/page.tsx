
import { SignUpForm } from '@/components/auth/signup-form'
import { AuthSlider } from '@/components/auth/slider'
import { ScrollArea } from "@/components/ui/scroll-area"



export default function SignupPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSlider />
      <main className=" bg-gradient-to-br from-blue-50 to-white">
        <ScrollArea className='h-screen'>

        <div className='flex items-center justify-center py-8 w-11/12 mx-auto min-h-screen'>

        <SignUpForm />

        </div>
        </ScrollArea>
        
      </main>
    </div>
  )
}

