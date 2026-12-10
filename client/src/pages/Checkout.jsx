import React, { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  MapPin,
  Plus,
  CreditCard,
  Banknote,
  User,
  Mail,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Lock,
  X
} from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import PageHero from '../components/PageHero'
import { toast } from 'react-hot-toast'
import EcommerceLoader from '../components/EcommerceLoader'

const INDIA_LOCATION_DATA = {
  "Andhra Pradesh": ["Anantapur", "Chittoor", "East Godavari", "Guntur", "Krishna", "Kurnool", "Prakasam", "Srikakulam", "Sri Potti Sriramulu Nellore", "Visakhapatnam", "Vizianagaram", "West Godavari", "YSR Kadapa"],
  "Arunachal Pradesh": ["Tawang", "West Kameng", "East Kameng", "Papum Pare", "Kurung Kumey", "Kra Daadi", "Lower Subansiri", "Upper Subansiri", "West Siang", "East Siang", "Siang", "Upper Siang", "Lower Siang", "Lower Dibang Valley", "Upper Dibang Valley", "Anjaw", "Lohit", "Namsai", "Changlang", "Tirap", "Longding"],
  "Assam": ["Baksa", "Barpeta", "Biswanath", "Bongaigaon", "Cachar", "Charaideo", "Chirang", "Darrang", "Dhemaji", "Dhubri", "Dibrugarh", "Dima Hasao", "Goalpara", "Golaghat", "Hailakandi", "Hojai", "Jorhat", "Kamrup Metropolitan", "Kamrup", "Karbi Anglong", "Karimganj", "Kokrajhar", "Lakhimpur", "Majuli", "Morigaon", "Nagaon", "Nalbari", "Sivasagar", "Sonitpur", "South Salmara-Mankachar", "Tinsukia", "Udalguri", "West Karbi Anglong"],
  "Bihar": ["Araria", "Arwal", "Aurangabad", "Banka", "Begusarai", "Bhagalpur", "Bhojpur", "Buxar", "Darbhanga", "East Champaran", "Gaya", "Gopalganj", "Jamui", "Jehanabad", "Kaimur", "Katihar", "Khagaria", "Kishanganj", "Lakhisarai", "Madhepura", "Madhubani", "Munger", "Muzaffarpur", "Nalanda", "Nawada", "Patna", "Purnia", "Rohtas", "Saharsa", "Samastipur", "Saran", "Sheikhpura", "Sheohar", "Sitamarhi", "Siwan", "Supaul", "Vaishali", "West Champaran"],
  "Chhattisgarh": ["Balod", "Baloda Bazar", "Balrampur", "Bastar", "Bemetara", "Bijapur", "Bilaspur", "Dantewada", "Dhamtari", "Durg", "Gariaband", "Janogir-Champa", "Jashpur", "Kabirdham", "Kanker", "Kondagaon", "Korba", "Korea", "Mahasamund", "Mungeli", "Narayanpur", "Raigarh", "Raipur", "Rajnandgaon", "Sukma", "Surajpur", "Surguja"],
  "Goa": ["North Goa", "South Goa"],
  "Gujarat": ["Ahmedabad", "Amreli", "Anand", "Aravalli", "Banaskantha", "Bharuch", "Bhavnagar", "Botad", "Chhota Udepur", "Dahod", "Dangs", "Devbhoomi Dwarka", "Gandhinagar", "Gir Somnath", "Jamnagar", "Junagadh", "Kutch", "Mahisagar", "Morbi", "Narmada", "Navsari", "Panchmahal", "Patan", "Porbandar", "Rajkot", "Sabarkantha", "Surat", "Surendranagar", "Tapi", "Vadodara", "Valsad"],
  "Haryana": ["Ambala", "Bhiwani", "Charkhi Dadri", "Faridabad", "Fatehabad", "Gurugram", "Hisar", "Jhajjar", "Jind", "Kaithal", "Karnal", "Kurukshetra", "Mahendragarh", "Nuh", "Palwal", "Panchkula", "Panipat", "Rohtak", "Sirsa", "Sonipat", "Yamunanagar"],
  "Himachal Pradesh": ["Bilaspur", "Chamba", "Hamirpur", "Kangra", "Kinnaur", "Kullu", "Lahaul and Spiti", "Mandi", "Shimla", "Sirmaur", "Solan", "Una"],
  "Jharkhand": ["Bokaro", "Chatra", "Deoghar", "Dhanbad", "Dumka", "East Singhbhum", "Garhwa", "Giridih", "Godda", "Gumla", "Hazaribagh", "Jamtara", "Khunti", "Koderma", "Latehar", "Lohardaga", "Pakur", "Palamu", "Ramgarh", "Ranchi", "Sahibganj", "Seraikela Kharsawan", "Simdega", "West Singhbhum"],
  "Karnataka": ["Bagalkot", "Ballari", "Belagavi", "Bengaluru Rural", "Bengaluru Urban", "Bidar", "Chamarajanagar", "Chikkaballapur", "Chikkamagaluru", "Chitradurga", "Dakshina Kannada", "Davanagere", "Dharwad", "Gadag", "Hassan", "Haveri", "Kalaburagi", "Kodagu", "Kolar", "Koppal", "Mandya", "Mysuru", "Raichur", "Ramanagara", "Shivamogga", "Tumakuru", "Udupi", "Uttara Kannada", "Vijayapura", "Yadgir"],
  "Kerala": ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Wayanad", "Palakkand", "Pathanamthitta", "Thiruvananthapuram", "Thrissur"],
  "Madhya Pradesh": ["Agar Malwa", "Alirajpur", "Anuppur", "Ashoknagar", "Balaghat", "Barwani", "Betul", "Bhind", "Bhopal", "Burhanpur", "Chhatarpur", "Chhindwara", "Damoh", "Datia", "Dewas", "Dhar", "Dindori", "Guna", "Gwalior", "Harda", "Hoshangabad", "Indore", "Jabalpur", "Jhabua", "Katni", "Khandwa", "Khargone", "Mandla", "Mandsaur", "Morena", "Narsinghpur", "Neemuch", "Panna", "Raisen", "Rajgarh", "Ratlam", "Rewa", "Sagar", "Satna", "Sehore", "Seoni", "Shahdol", "Shajapur", "Sheopur", "Shivpuri", "Sidhi", "Singrauli", "Tikamgarh", "Ujjain", "Umaria", "Vidisha"],
  "Maharashtra": ["Ahmednagar", "Akola", "Amravati", "Aurangabad", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Dhule", "Gadcliroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban", "Nagpur", "Nanded", "Nandurbar", "Nashik", "Osmanabad", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara", "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal"],
  "Manipur": ["Bishnupur", "Chandel", "Churachandpur", "Imphal East", "Imphal West", "Jiribam", "Kakching", "Kamjong", "Kangpokpi", "Noney", "Pherzawl", "Senapati", "Tamenglong", "Tengnoupal", "Thoubal", "Ukhrul"],
  "Meghalaya": ["East Garo Hills", "East Jaintia Hills", "East Khasi Hills", "North Garo Hills", "Ribhoi", "South Garo Hills", "South West Garo Hills", "South West Khasi Hills", "West Garo Hills", "West Jaintia Hills", "West Khasi Hills"],
  "Mizoram": ["Aizawl", "Champhai", "Kolasib", "Lawngtlai", "Lunglei", "Mamit", "Saiha", "Serchhip"],
  "Nagaland": ["Dimapur", "Kiphire", "Kohima", "Longleng", "Mokokchung", "Mon", "Peren", "Phek", "Tuensang", "Wokha", "Zunheboto"],
  "Odisha": ["Angul", "Balangir", "Balasore", "Bargarh", "Bhadrak", "Boudh", "Cuttack", "Deogarh", "Dhenkanal", "Gajapati", "Ganjam", "Jagatsinghpur", "Jajpur", "Jharsuguda", "Kalahandi", "Kandhamal", "Kendrapara", "Kendujhar", "Khordha", "Koraput", "Malkangiri", "Mayurbhanj", "Nabarangpur", "Nayagarh", "Nuapada", "Puri", "Rayagada", "Sambalpur", "Sonepur", "Sundargarh"],
  "Punjab": ["Amritsar", "Barnala", "Bathinda", "Faridkot", "Fatehgarh Sahib", "Fazilka", "Ferozepur", "Gurdaspur", "Hoshiarpur", "Jalandhar", "Kapurthala", "Ludhiana", "Mansa", "Moga", "Muktsar", "Pathankot", "Patiala", "Rupnagar", "Sahibzada Ajit Singh Nagar", "Sangrur", "Shahid Bhagat Singh Nagar", "Sri Muktsar Sahib", "Tarn Taran"],
  "Rajasthan": ["Ajmer", "Alwar", "Banswara", "Baran", "Barmer", "Bharatpur", "Bhilwara", "Bikaner", "Bundi", "Chittorgarh", "Churu", "Dausa", "Dholpur", "Dungarpur", "Hanumangarh", "Jaipur", "Jaisalmer", "Jalore", "Jhalawar", "Jhunjhunu", "Jodhpur", "Karauli", "Kota", "Nagaur", "Pali", "Pratapgarh", "Rajsamand", "Sawai Madhopur", "Sikar", "Sirohi", "Sri Ganganagar", "Tonk", "Udaipur"],
  "Sikkim": ["East Sikkim", "North Sikkim", "South Sikkim", "West Sikkim"],
  "Tamil Nadu": ["Ariyalur", "Chengalpattu", "Chennai", "Coimbatore", "Cuddalore", "Dharmapuri", "Dindigul", "Erode", "Kallakurichi", "Kanchipuram", "Kanyakumari", "Karur", "Krishnagiri", "Madurai", "Mayiladuthurai", "Nagapattinam", "Namakkal", "Nilgiris", "Perambalur", "Pudukkottai", "Ramanathapuram", "Ranipet", "Salem", "Sivaganga", "Tenkasi", "Thanjavur", "Theni", "Thoothukudi", "Tiruchirappalli", "Tirunelveli", "Tirupathur", "Tiruppur", "Tiruvallur", "Tiruvannamalai", "Tiruvarur", "Vellore", "Viluppuram", "Virudhunagar"],
  "Telangana": ["Adilabad", "Bhadradri Kothagudem", "Hyderabad", "Jagtial", "Jangaon", "Jayashankar Bhupalpally", "Jogulamba Gadwal", "Kamareddy", "Karimnagar", "Khammam", "Komaram Bheem Asifabad", "Mahabubabad", "Mahabubnagar", "Mancherial", "Medak", "Medchal-Malkajgiri", "Mulugu", "Nagarkurnool", "Nalgonda", "Narayanpet", "Nirmal", "Nizamabad", "Peddapalli", "Rajanna Sircilla", "Rangareddy", "Sangareddy", "Siddipet", "Suryapet", "Vikarabad", "Wanaparthy", "Warangal Rural", "Warangal Urban", "Yadadri Bhuvanagiri"],
  "Tripura": ["Dhalai", "Gomati", "Khowai", "North Tripura", "Sepahijala", "South Tripura", "Unakoti", "West Tripura"],
  "Uttar Pradesh": ["Agra", "Aligarh", "Allahabad", "Ambedkar Nagar", "Amethi", "Amroha", "Auraiya", "Azamgarh", "Baghpat", "Bahraich", "Ballia", "Balrampur", "Banda", "Barabanki", "Bareilly", "Basti", "Bhadohi", "Bijnor", "Budaun", "Bulandshahr", "Chandauli", "Chitrakoot", "Deoria", "Etah", "Etawah", "Faizabad", "Farrukhabad", "Fatehpur", "Firozabad", "Gautam Buddha Nagar", "Ghaziabad", "Ghazipur", "Gonda", "Gorakhpur", "Hamirpur", "Hapur", "Hardoi", "Hathras", "Jalaun", "Jaunpur", "Jhansi", "Kannauj", "Kanpur Dehat", "Kanpur Nagar", "Kasganj", "Kaushambi", "Kheri", "Kushinagar", "Lalitpur", "Lucknow", "Maharajganj", "Mahoba", "Mainpuri", "Mathura", "Mau", "Meerut", "Mirzapur", "Moradabad", "Muzaffarnagar", "Pilibhit", "Pratapgarh", "RaeBareli", "Rampur", "Saharanpur", "Sambhal", "Sant Kabir Nagar", "Shahjahanpur", "Shamli", "Shravasti", "Siddharthnagar", "Sitapur", "Sonbhadra", "Sultanpur", "Unnao", "Varanasi"],
  "Uttarakhand": ["Almora", "Bageshwar", "Chamoli", "Champawat", "Dehradun", "Haridwar", "Nainital", "Pauri Garhwal", "Pithoragarh", "Rudraprayag", "Tehri Garhwal", "Udham Singh Nagar", "Uttarkashi"],
  "West Bengal": ["Alipurduar", "Bankura", "Birbhum", "Cooch Behar", "Dakshin Dinajpur", "Darjeeling", "Hooghly", "Howrah", "Jalpaiguri", "Jhargram", "Kalimpong", "Kolkata", "Malda", "Murshidabad", "Nadia", "North 24 Parganas", "Paschim Bardhaman", "Paschim Medinipur", "Purba Bardhaman", "Purba Medinipur", "Purulia", "South 24 Parganas", "Uttar Dinajpur"]
}

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    )
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true })
      existingScript.addEventListener('error', () => resolve(false), { once: true })
      return
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

const Checkout = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const token = localStorage.getItem('token')

  const stateSubtotal = Number(location.state?.subtotal)
  const storedSubtotal = Number(sessionStorage.getItem('checkout_subtotal'))
  const orderAmount =
    Number.isFinite(stateSubtotal) && stateSubtotal > 0
      ? stateSubtotal
      : Number.isFinite(storedSubtotal) && storedSubtotal > 0
      ? storedSubtotal
      : 0

  const [userProfile, setUserProfile] = useState({ name: '', email: '' })
  const [addresses, setAddresses] = useState([])
  const [selectedAddressId, setSelectedAddressId] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('online') // 'online' or 'cod'
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isProcessingRedirect, setIsProcessingRedirect] = useState(false)

  // Courier charge per seller package (pickup PIN -> drop PIN), from Shypfy
  const [shipQuote, setShipQuote] = useState(null)
  const [shipLoading, setShipLoading] = useState(false)
  const [shipError, setShipError] = useState('')

  // Delivery charge = Shypfy courier estimate for the selected address; it is added to the total.
  const shippingReady = !!shipQuote && shipQuote.payable_shipping != null && !shipLoading
  const shippingCharge = shippingReady ? Number(shipQuote.payable_shipping) : 0
  const grandTotal = Math.round((orderAmount + shippingCharge) * 100) / 100
  const money = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })

  const [showAddForm, setShowAddForm] = useState(false)
  const [addressForm, setAddressForm] = useState({
    tag: 'Home', phone: '', streetName: '', landmark: '', city: '', state: '', district: '', pincode: ''
  })

  useEffect(() => {
    if (Number.isFinite(stateSubtotal) && stateSubtotal > 0) {
      sessionStorage.setItem('checkout_subtotal', String(stateSubtotal))
    }
  }, [stateSubtotal])

  useEffect(() => {
    if (!token || !selectedAddressId) { setShipQuote(null); return }
    let off = false
    const run = async () => {
      setShipLoading(true)
      setShipError('')
      try {
        const res = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/shipping/estimate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ address_id: selectedAddressId, payment_method: paymentMethod })
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.message || 'Could not fetch shipping charges.')
        if (!off) setShipQuote(data)
      } catch (err) {
        if (!off) { setShipQuote(null); setShipError(err.message) }
      } finally {
        if (!off) setShipLoading(false)
      }
    }
    run()
    return () => { off = true }
  }, [token, selectedAddressId, paymentMethod])

  useEffect(() => {
    if (!token) {
      toast.error('Please log in to continue to checkout.')
      navigate('/login')
      return
    }

    const loadCheckoutCoreData = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (response.ok) {
          const data = await response.json()
          setUserProfile(data.user || { name: '', email: '' })
          setAddresses(data.addresses || [])
          if (data.addresses && data.addresses.length > 0) {
            setSelectedAddressId(data.addresses[0].id)
          }
        } else {
          toast.error('Failed to load checkout settings.')
        }
      } catch (err) {
        console.error('Failed loading user profile:', err)
        toast.error('Network problem loading profile information.')
      } finally {
        setIsLoading(false)
      }
    }
    loadCheckoutCoreData()
  }, [token, navigate])

  const handleAddNewAddress = async (e) => {
    e.preventDefault()
    if (!addressForm.tag || !addressForm.phone || !addressForm.streetName || !addressForm.city || !addressForm.state || !addressForm.district || !addressForm.pincode) {
      toast.error('Please fill all mandatory address fields.')
      return
    }

    const addressToastId = toast.loading('Saving new address details...')

    try {
      const response = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/profile/address`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(addressForm)
      })
      if (response.ok) {
        const addedAddress = await response.json()
        setAddresses(prev => [...prev, addedAddress])
        setSelectedAddressId(addedAddress.id)
        setShowAddForm(false)
        setAddressForm({ tag: 'Home', phone: '', streetName: '', landmark: '', city: '', state: '', district: '', pincode: '' })
        toast.success('Address saved to profile!', { id: addressToastId })
      } else {
        toast.error('Could not save address. Check input fields.', { id: addressToastId })
      }
    } catch (err) {
      console.error('Error creating address:', err)
      toast.error('Network error. Address creation failed.', { id: addressToastId })
    }
  }

  const handlePlaceOrder = async () => {
    if (isSubmitting) return

    if (!selectedAddressId) {
      toast.error('Please select or add a delivery address to proceed.')
      return
    }

    const numericOrderAmount = Number(orderAmount)
    if (!Number.isFinite(numericOrderAmount) || numericOrderAmount <= 0) {
      toast.error('Invalid order amount. Please return to Cart and try again.')
      return
    }

    if (!shippingReady) {
      toast.error(shipError || 'Delivery charge is not available for this address yet.')
      return
    }

    if (paymentMethod === 'cod') {
      setIsSubmitting(true)
      const codToastId = toast.loading('Placing Cash on Delivery order...')
      try {
        const res = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/payment/cod`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ address_id: selectedAddressId })
        })

        const data = await res.json().catch(() => ({}))

        if (res.ok) {
          sessionStorage.removeItem('checkout_subtotal')
          toast.success('Order placed successfully via COD!', { id: codToastId, duration: 3000 })
          setIsProcessingRedirect(true)
          setTimeout(() => {
            navigate('/orders')
          }, 1200)
        } else {
          setIsSubmitting(false)
          toast.error(data.message || 'Failed to place COD order.', { id: codToastId })
        }
      } catch (err) {
        console.error('COD error:', err)
        setIsSubmitting(false)
        toast.error('Network error processing COD order.', { id: codToastId })
      }
    } else {
      setIsSubmitting(true)
      const gatewayToastId = toast.loading('Initializing secure payment session...')

      try {
        const sdkLoaded = await loadRazorpayScript()
        if (!sdkLoaded || !window.Razorpay) {
          throw new Error('Razorpay payment gateway script could not be loaded.')
        }

        const responseOrder = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/payment/order`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ address_id: selectedAddressId })
        })

        const orderData = await responseOrder.json().catch(() => ({}))

        if (!responseOrder.ok || !orderData?.id) {
          throw new Error(orderData?.message || 'Could not instantiate transaction order.')
        }

        toast.dismiss(gatewayToastId)

        const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_T5NEmNwILnfzHd'

        const options = {
          key: razorpayKey,
          amount: orderData.amount,
          currency: orderData.currency || 'INR',
          name: 'AVG Mart',
          description: `Order #${String(orderData.id).slice(-8).toUpperCase()}`,
          image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200',
          order_id: orderData.id,
          handler: async function (response) {
            const verificationToastId = toast.loading('Verifying transaction...')

            try {
              const verifyRes = await fetch(`${import.meta.env.VITE_APP_BASE_URL}/api/auth/payment/verify`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  address_id: selectedAddressId
                })
              })

              const verifyData = await verifyRes.json().catch(() => ({}))

              if (verifyRes.ok) {
                sessionStorage.removeItem('checkout_subtotal')
                toast.success('Payment successful! Redirecting to orders...', { id: verificationToastId, duration: 3000 })
                setIsProcessingRedirect(true)
                setTimeout(() => {
                  navigate('/orders')
                }, 1200)
              } else {
                setIsSubmitting(false)
                toast.error(verifyData?.message || 'Payment verification failed.', { id: verificationToastId })
              }
            } catch (verifyErr) {
              console.error('Verification processing error:', verifyErr)
              setIsSubmitting(false)
              toast.error('Network error verifying payment.', { id: verificationToastId })
            }
          },
          prefill: {
            name: userProfile.name || '',
            email: userProfile.email || ''
          },
          notes: {
            address_id: String(selectedAddressId)
          },
          theme: {
            color: '#0B2A5B',
            backdrop_color: '#ffffff',
            hide_topbar: false
          },
          modal: {
            confirm_close: true,
            ondismiss: function () {
              setIsSubmitting(false)
              toast.error('Payment process cancelled.')
            }
          }
        }

        const rzp = new window.Razorpay(options)
        rzp.on('payment.failed', function (resp) {
          setIsSubmitting(false)
          toast.error(resp?.error?.description || 'Payment failed. Please try again.')
        })
        rzp.open()
      } catch (error) {
        console.error('Payment routing error:', error)
        setIsSubmitting(false)
        toast.error(error.message || 'Could not initialize the checkout gateway.', { id: gatewayToastId })
      }
    }
  }

  const calculateDefaultEstimatedArrival = () => {
    try {
      const parsedDate = new Date()
      parsedDate.setDate(parsedDate.getDate() + 6)
      const targetDay = String(parsedDate.getDate()).padStart(2, '0')
      const targetMonth = String(parsedDate.getMonth() + 1).padStart(2, '0')
      const targetYear = parsedDate.getFullYear()
      return `${targetDay}/${targetMonth}/${targetYear}`
    } catch (e) {
      return 'Within 6 Days'
    }
  }

  if (isLoading) {
    return (
      <>
        <Navbar />
        <div className="bg-cream min-h-screen py-12 px-4 flex items-center justify-center">
          <div className="bg-white rounded-3xl ring-1 ring-black/5 shadow-primary/5 p-12 w-full max-w-md shadow-sm relative overflow-hidden min-h-[300px]">
            <EcommerceLoader message="Initializing Checkout..." />
          </div>
        </div>
        <Footer />
      </>
    )
  }

  return (
    <>
      <Navbar />
      <div className="bg-cream text-gray-900 min-h-screen pb-24 md:pb-12">
        <PageHero crumb="Checkout" title="Almost" highlight="there" subtitle="Choose an address and payment method." step={2} />


        {isProcessingRedirect && (
          <div className="fixed inset-0 z-50 bg-white/80 backdrop-blur-md flex items-center justify-center">
            <EcommerceLoader message="Order Confirmed! Redirecting..." />
          </div>
        )}

        <div className="relative -mt-16 max-w-6xl mx-auto space-y-6 px-4">

          <button
            onClick={() => navigate('/cart')}
            className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-primary shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Cart
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-left">

            <div className="lg:col-span-7 space-y-5">

              {/* Profile Card */}
              <div className="bg-white rounded-3xl ring-1 ring-black/5 shadow-primary/5 p-5 shadow-sm space-y-3">
                <h3 className="text-sm font-black uppercase tracking-tight text-gray-900 border-b border-gray-100 pb-2">
                  Account Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-medium">
                  <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-200/60">
                    <User className="w-4 h-4 text-gray-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Full Name</p>
                      <p className="text-gray-900 font-bold truncate">{userProfile.name || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-xl border border-gray-200/60">
                    <Mail className="w-4 h-4 text-gray-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Email Address</p>
                      <p className="text-gray-900 font-bold truncate">{userProfile.email || 'N/A'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Address Selection Card */}
              <div className="bg-white rounded-3xl ring-1 ring-black/5 shadow-primary/5 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2 text-xs font-black uppercase tracking-tight text-gray-900">
                    <MapPin className="w-4 h-4 text-accent" /> Select Delivery Address
                  </div>
                  <button
                    onClick={() => setShowAddForm(!showAddForm)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-lg transition-all uppercase tracking-wider cursor-pointer"
                  >
                    {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>{showAddForm ? 'Cancel' : 'New Address'}</span>
                  </button>
                </div>

                {showAddForm && (
                  <form onSubmit={handleAddNewAddress} className="bg-gray-50 border border-gray-200 p-4 rounded-xl space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Tag (e.g. Home, Work)</label>
                        <input
                          type="text" required value={addressForm.tag}
                          onChange={(e) => setAddressForm({ ...addressForm, tag: e.target.value })}
                          placeholder="Home / Work"
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Phone Number</label>
                        <input
                          type="tel" required value={addressForm.phone}
                          onChange={(e) => setAddressForm({ ...addressForm, phone: e.target.value.replace(/\D/g, '') })}
                          placeholder="10-digit Mobile" maxLength="12"
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Street Name / House No.</label>
                      <input
                        type="text" required value={addressForm.streetName}
                        onChange={(e) => setAddressForm({ ...addressForm, streetName: e.target.value })}
                        placeholder="Flat, House No., Building, Street"
                        className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Landmark</label>
                        <input
                          type="text" value={addressForm.landmark}
                          onChange={(e) => setAddressForm({ ...addressForm, landmark: e.target.value })}
                          placeholder="Near landmark (optional)"
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">City</label>
                        <input
                          type="text" required value={addressForm.city}
                          onChange={(e) => setAddressForm({ ...addressForm, city: e.target.value })}
                          placeholder="City"
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">State</label>
                        <select
                          required value={addressForm.state}
                          onChange={(e) => setAddressForm({ ...addressForm, state: e.target.value, district: '' })}
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none cursor-pointer"
                        >
                          <option value="">Select State</option>
                          {Object.keys(INDIA_LOCATION_DATA).map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">District</label>
                        <select
                          required disabled={!addressForm.state} value={addressForm.district}
                          onChange={(e) => setAddressForm({ ...addressForm, district: e.target.value })}
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none cursor-pointer disabled:opacity-50"
                        >
                          <option value="">Select District</option>
                          {addressForm.state && INDIA_LOCATION_DATA[addressForm.state]?.map((dst) => (
                            <option key={dst} value={dst}>{dst}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-400 uppercase">Pincode</label>
                        <input
                          type="text" required maxLength="6" value={addressForm.pincode}
                          onChange={(e) => setAddressForm({ ...addressForm, pincode: e.target.value.replace(/\D/g, '') })}
                          placeholder="6-digit Pincode"
                          className="w-full bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-primary/10 p-2.5 text-xs rounded-xl text-gray-900 font-medium outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-primary hover:opacity-90 text-white text-xs font-bold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
                    >
                      Save Address
                    </button>
                  </form>
                )}

                {addresses.length === 0 ? (
                  <div className="text-center py-8 bg-gray-50 rounded-xl border border-dashed border-gray-200 space-y-2">
                    <p className="text-xs text-gray-500 font-medium">No delivery addresses found in your profile.</p>
                    <p className="text-[10px] text-emerald-600 uppercase font-bold">Please add an address to complete checkout.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3">
                    {addresses.map((addr) => {
                      const isSelected = selectedAddressId === addr.id
                      return (
                        <div
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`p-4 rounded-xl border text-left cursor-pointer transition-all flex items-start gap-3.5 relative ${isSelected
                              ? 'bg-primary/5 border-primary ring-2 ring-primary/20 shadow-sm'
                              : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                            }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {isSelected ? (
                              <CheckCircle2 className="w-5 h-5 text-primary" />
                            ) : (
                              <div className="w-5 h-5 rounded-full border border-gray-300" />
                            )}
                          </div>
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="text-[9px] font-black uppercase px-2 py-0.5 rounded text-primary tracking-wider"
                                style={{ backgroundColor: 'var(--color-accent)' }}
                              >
                                {addr.tag}
                              </span>
                              <span className="text-[11px] font-bold text-gray-500">{addr.phone}</span>
                            </div>
                            <p className="text-xs font-medium text-gray-700 leading-relaxed">
                              {addr.street_name || addr.streetName}, {addr.landmark && `${addr.landmark}, `}
                              {addr.city}, {addr.district}, {addr.state} - <span className="font-bold text-gray-900">{addr.pincode}</span>
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* PAYMENT METHOD SELECTION CARD */}
              <div className="bg-white rounded-3xl ring-1 ring-black/5 shadow-primary/5 p-5 shadow-sm space-y-4">
                <h3 className="text-sm font-black uppercase tracking-tight text-gray-900 border-b border-gray-100 pb-2">
                  Select Payment Method
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setPaymentMethod('online')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                      paymentMethod === 'online'
                        ? 'bg-primary/5 border-primary ring-2 ring-primary/20 shadow-sm'
                        : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <CreditCard className={`w-5 h-5 ${paymentMethod === 'online' ? 'text-primary' : 'text-gray-400'}`} />
                    <div>
                      <p className="text-xs font-bold text-gray-900">Pay Online</p>
                      <p className="text-[10px] text-gray-500">Cards, UPI, Netbanking (Razorpay)</p>
                    </div>
                  </div>

                  <div
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                      paymentMethod === 'cod'
                        ? 'bg-primary/5 border-primary ring-2 ring-primary/20 shadow-sm'
                        : 'bg-gray-50 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Banknote className={`w-5 h-5 ${paymentMethod === 'cod' ? 'text-primary' : 'text-gray-400'}`} />
                    <div>
                      <p className="text-xs font-bold text-gray-900">Cash on Delivery</p>
                      <p className="text-[10px] text-gray-500">Pay cash upon delivery handoff</p>
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* RIGHT COLUMN: ORDER SUMMARY */}
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 shadow-xl border-t-[6px] border-accent space-y-5 lg:sticky lg:top-24">
              <h3 className="text-sm font-black uppercase tracking-tight text-gray-900 border-b border-gray-100 pb-3">
                Order Summary
              </h3>

              <div className="space-y-2.5 text-xs font-medium text-gray-600 border-b border-gray-100 pb-4">
                <div className="flex justify-between items-center">
                  <span>Subtotal</span>
                  <span className="font-bold text-gray-900">₹{orderAmount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Delivery charge</span>
                  {shipLoading ? (
                    <span className="text-[11px] text-gray-400">Calculating...</span>
                  ) : shippingReady ? (
                    shippingCharge > 0 ? (
                      <span className="font-bold text-gray-900">₹{money(shippingCharge)}</span>
                    ) : (
                      <span className="text-emerald-600 uppercase text-[10px] font-extrabold bg-emerald-50 px-2 py-0.5 rounded">FREE</span>
                    )
                  ) : (
                    <span className="text-[11px] text-gray-400">Select an address</span>
                  )}
                </div>

                {/* Courier charge: seller (pickup) PIN -> your (drop) PIN */}
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-500">Delivery charge breakdown</span>
                    {shippingReady && (
                      <span className="font-black text-gray-900">₹{money(shippingCharge)}</span>
                    )}
                  </div>
                  {shipLoading && <p className="text-[11px] text-gray-400">Calculating shipping charges...</p>}
                  {!shipLoading && shipError && <p className="text-[11px] text-amber-700">{shipError}</p>}
                  {!shipLoading && !shipQuote && !shipError && <p className="text-[11px] text-gray-400">Select a delivery address to see shipping charges.</p>}
                  {!shipLoading && shipQuote?.packages?.map((p) => (
                    <div key={p.seller_key} className="text-[11px] leading-snug border-t border-gray-100 pt-2 first:border-t-0 first:pt-0">
                      <div className="flex justify-between gap-2">
                        <span className="font-bold text-gray-800 truncate">{p.seller_name}</span>
                        {p.serviceable && p.charge
                          ? <span className="font-bold text-gray-900 shrink-0">₹{Number(p.charge.total).toLocaleString('en-IN')}</span>
                          : <span className="font-bold text-rose-600 shrink-0">Not serviceable</span>}
                      </div>
                      <div className="text-gray-500">
                        Pickup {p.from_pincode}{p.from_city ? ` (${p.from_city})` : ''} → Drop {p.to_pincode}{p.to_city ? ` (${p.to_city})` : ''}
                      </div>
                      <div className="text-gray-400">
                        {(p.items || []).map((i) => `${i.name} x${i.quantity}`).join(', ')}
                        {p.eta_days && p.eta_days[0] != null ? ` · ${p.eta_days[0]}-${p.eta_days[1]} days` : ''}
                      </div>
                      {!p.serviceable && p.error && <div className="text-rose-600">{p.error}</div>}
                    </div>
                  ))}
                  {shipQuote && !shipLoading && (
                    <p className="text-[10px] text-gray-400">
                      {shippingReady
                        ? 'This delivery charge is added to your order total.'
                        : 'Delivery charge could not be calculated for this address. Please choose another address.'}
                    </p>
                  )}
                </div>
                <div className="flex justify-between items-center text-gray-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" /> Estimated Arrival
                  </span>
                  <span className="font-bold text-gray-900">{calculateDefaultEstimatedArrival()}</span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div>
                  <span className="text-xs font-black uppercase text-gray-900 block">Grand Total</span>
                  <span className="text-[10px] text-gray-400">Subtotal + delivery, all taxes included</span>
                </div>
                <span
                  className="inline-flex items-center justify-center font-semibold text-primary font-black px-1.5 py-0.5 text-2xl rounded-xl"
                  style={{
                    backgroundColor: 'var(--color-accent)',
                    // boxShadow: '3px 3px 0 0 var(--color-primary)',
                  }}
                >
                  ₹{money(grandTotal)}
                </span>
              </div>

              <button
                onClick={handlePlaceOrder}
                disabled={isSubmitting || shipLoading || !shippingReady}
                className="w-full inline-flex items-center justify-center gap-2 bg-accent hover:brightness-95 disabled:opacity-60 text-primary px-6 py-3.5 font-extrabold uppercase tracking-wider text-xs rounded-xl shadow-md transition-all cursor-pointer active:scale-98"
              >
                {paymentMethod === 'cod' ? (
                  <>
                    <Banknote className="w-4 h-4" /> {isSubmitting ? 'Placing Order...' : 'Place COD Order'}
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" /> {isSubmitting ? 'Processing...' : 'Pay & Place Order'}
                  </>
                )}
              </button>

              <div className="pt-2 border-t border-gray-100 space-y-1.5 text-center">
                <div className="flex items-center justify-center gap-1.5 text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{paymentMethod === 'cod' ? 'Cash on Delivery Guaranteed' : 'Secured by Razorpay Gateway'}</span>
                </div>
                <p className="text-[9px] text-gray-400 leading-tight">
                  By placing this order, you agree to our Terms of Service & Privacy Policy.
                </p>
              </div>

            </div>

          </div>
        </div>
      </div>
      <Footer />
    </>
  )
}

export default Checkout