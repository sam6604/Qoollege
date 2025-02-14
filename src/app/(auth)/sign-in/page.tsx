import { AuthSlider} from '@/components/auth/slider'
import { LoginForm } from '@/components/auth/login-form'



export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <AuthSlider />
      <main className=" bg-gradient-to-br from-blue-50 to-white">
        <div className='h-full flex items-center justify-center py-8 w-11/12 mx-auto'>

        <LoginForm />
        </div>
      </main>
    </div>
  )
}

