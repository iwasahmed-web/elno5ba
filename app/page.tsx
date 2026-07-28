'use client';
import React, { useState, useEffect } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc, 
  setDoc,
  getDoc
} from 'firebase/firestore';

// ----------------------------------------------------
// 1. تهيئة الفايربيز بمفاتيح مشروعك الفعلي (elno5ba-b7f8f)
// ----------------------------------------------------
const firebaseConfig = {
  apiKey: "AIzaSyDro4HhDnGJl7Qu8vElAdCgXtG8knX3fvY",
  authDomain: "elno5ba-b7f8f.firebaseapp.com",
  projectId: "elno5ba-b7f8f",
  storageBucket: "elno5ba-b7f8f.firebasestorage.app",
  messagingSenderId: "51810041050",
  appId: "1:51810041050:web:2425b778fcccefb2a4b9e3"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);

// دالة تحويل أي رابط يوتيوب إلى رابط تشغيل داخلي (Embed)
const getYouTubeEmbedUrl = (url: string) => {
  if (!url) return '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}?autoplay=1&rel=0&modestbranding=1`;
  }
  return url;
};

// ----------------------------------------------------
// 2. واجهات البيانات (Interfaces)
// ----------------------------------------------------
interface TeacherProfile {
  id: string;
  name: string;
  subject: string;
  avatarUrl: string;
  bio: string;
  status: 'pending' | 'approved';
}

interface Lesson {
  id: string;
  title: string;
  teacher: string;
  teacherId: string;
  subject: string;
  grade: string;
  price: number;
  originalPrice?: number;
  videoUrl: string;
  thumbnailUrl: string;
}

interface User {
  id: string;
  name: string;
  phone: string;
  grade: string;
  unlockedLessonIds: string[];
}

interface PurchaseRequest {
  id: string;
  userId: string;
  studentName: string;
  studentPhone: string;
  lessonId: string;
  lessonTitle: string;
  price: number;
  senderPhone: string;
  status: 'pending' | 'approved';
}

interface ChatMessage {
  id: string;
  teacherId: string;
  senderName: string;
  text: string;
  time: string;
  createdAt: number;
}

export default function SecureAdvancedPlatform() {
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');

  // نظام التنبيهات العائمة
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // جلسة المستخدم
  const [userRole, setUserRole] = useState<'student' | 'teacher' | 'owner' | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentTeacher, setCurrentTeacher] = useState<TeacherProfile | null>(null);

  // تسجيل الطلاب
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [inputName, setInputName] = useState('');
  const [inputPhone, setInputPhone] = useState('');
  const [inputPassword, setInputPassword] = useState('');
  const [inputGrade, setInputGrade] = useState('الصف الأول الاعدادي');

  // تسجيل المدرسين
  const [teacherNameInput, setTeacherNameInput] = useState('');
  const [teacherSubjectInput, setTeacherSubjectInput] = useState('علوم');
  const [teacherBioInput, setTeacherBioInput] = useState('');
  const [teacherAvatarUrlInput, setTeacherAvatarUrlInput] = useState('');

  // البيانات السحابية الحية (Firestore)
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<PurchaseRequest[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  // بروفايل المدرس المعروض
  const [viewingTeacher, setViewingTeacher] = useState<TeacherProfile | null>(null);

  // إعدادات المالك والتحكم
  const [adminPassInput, setAdminPassInput] = useState('');
  const [showSecretOwnerModal, setShowSecretOwnerModal] = useState(false);
  const [platformCommission] = useState(20);
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState('01021135845');

  // البحث والتصنيفات
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('الكل');

  // الشات واللايف
  const [newChatText, setNewChatText] = useState('');
  const [selectedChatTeacherId, setSelectedChatTeacherId] = useState<string>('');
  const [activeLiveUrl, setActiveLiveUrl] = useState<string | null>(null);
  const [liveStreamInputUrl, setLiveStreamInputUrl] = useState('');
  const [selectedLessonForBuy, setSelectedLessonForBuy] = useState<Lesson | null>(null);
  const [senderPhoneInput, setSenderPhoneInput] = useState('');

  // إضافة حصة للمدرس
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('علوم');
  const [newGrade, setNewGrade] = useState('الصف الأول الاعدادي');
  const [newPrice, setNewPrice] = useState<number>(50);
  const [newVideoUrl, setNewVideoUrl] = useState('');

  // المشغل النشط
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);

  // ----------------------------------------------------
  // 3. المزامنة الحية مع Firebase Firestore
  // ----------------------------------------------------
  useEffect(() => {
    const unsubTeachers = onSnapshot(collection(db, 'teachers'), (querySnapshot) => {
      const data = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as TeacherProfile[];
      setTeachers(data);
      if (data.length > 0 && !selectedChatTeacherId) {
        setSelectedChatTeacherId(data[0].id);
      }
    });

    const unsubLessons = onSnapshot(collection(db, 'lessons'), (querySnapshot) => {
      const data = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Lesson[];
      setLessons(data);
    });

    const unsubRequests = onSnapshot(collection(db, 'purchaseRequests'), (querySnapshot) => {
      const data = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as PurchaseRequest[];
      setPurchaseRequests(data);
    });

    const unsubChat = onSnapshot(collection(db, 'chatMessages'), (querySnapshot) => {
      const data = querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as ChatMessage[];
      data.sort((a, b) => a.createdAt - b.createdAt);
      setChatMessages(data);
    });

    return () => {
      unsubTeachers();
      unsubLessons();
      unsubRequests();
      unsubChat();
    };
  }, []);

  // تحديث حالة الطالب
  useEffect(() => {
    if (currentUser?.id) {
      const unsubUser = onSnapshot(doc(db, 'users', currentUser.id), (docSnap) => {
        if (docSnap.exists()) {
          setCurrentUser({ id: docSnap.id, ...docSnap.data() } as User);
        }
      });
      return () => unsubUser();
    }
  }, [currentUser?.id]);

  // ----------------------------------------------------
  // 4. دالات التعامل مع النظام
  // ----------------------------------------------------
  const handleStudentAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputPhone || !inputPassword) return;

    const userId = inputPhone.trim();
    const userRef = doc(db, 'users', userId);

    if (authMode === 'register') {
      if (!inputName.trim()) {
        showToast('⚠️ يرجى كتابة الاسم بالكامل!');
        return;
      }
      const docSnap = await getDoc(userRef);
      if (docSnap.exists()) {
        showToast('⚠️ رقم الموبايل مسجل بالفعل!');
        return;
      }
      const newUser: User = {
        id: userId,
        name: inputName.trim(),
        phone: userId,
        grade: inputGrade,
        unlockedLessonIds: []
      };
      await setDoc(userRef, newUser);
      setCurrentUser(newUser);
      setUserRole('student');
      showToast('🎉 تم إنشاء حسابك بنجاح!');
    } else {
      const docSnap = await getDoc(userRef);
      if (docSnap.exists()) {
        setCurrentUser({ id: docSnap.id, ...docSnap.data() } as User);
        setUserRole('student');
        showToast('🚀 أهلاً بك مجدداً!');
      } else {
        showToast('❌ الحساب غير موجود!');
      }
    }
  };

  const handleTeacherAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherNameInput.trim()) return;

    let existingTeacher = teachers.find(t => t.name === teacherNameInput.trim());

    if (!existingTeacher) {
      const avatarUrl = teacherAvatarUrlInput.trim() || 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&auto=format&fit=crop&q=80';
      const teacherDocRef = doc(collection(db, 'teachers'));
      
      const newTeacher: TeacherProfile = {
        id: teacherDocRef.id,
        name: teacherNameInput.trim(),
        subject: teacherSubjectInput,
        avatarUrl: avatarUrl,
        bio: teacherBioInput || 'مدرس معتمد على منصة النخبة التعليمية.',
        status: 'pending'
      };

      await setDoc(teacherDocRef, newTeacher);
      existingTeacher = newTeacher;
      showToast('⏳ تم تقديم طلبك وستصلك موافقة المالك قريباً!');
    }

    setCurrentTeacher(existingTeacher);
    setUserRole('teacher');
  };

  const handleApproveTeacher = async (teacherId: string) => {
    await updateDoc(doc(db, 'teachers', teacherId), { status: 'approved' });
    showToast('✓ تم قبول المدرس بنجاح!');
  };

  const handleDeleteTeacher = async (teacherId: string) => {
    await deleteDoc(doc(db, 'teachers', teacherId));
    showToast('🗑️ تم حذف حساب المدرس.');
  };

  const handleOwnerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPassInput === 'nawal112007') {
      setUserRole('owner');
      setShowSecretOwnerModal(false);
      setAdminPassInput('');
      showToast('👑 أهلاً بك يا مالك المنصة!');
    } else {
      showToast('❌ كلمة مرور المالك خطأ!');
    }
  };

  const handleSendPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedLessonForBuy && currentUser && senderPhoneInput.trim()) {
      const newReq = {
        userId: currentUser.id,
        studentName: currentUser.name,
        studentPhone: currentUser.phone,
        lessonId: selectedLessonForBuy.id,
        lessonTitle: selectedLessonForBuy.title,
        price: selectedLessonForBuy.price,
        senderPhone: senderPhoneInput,
        status: 'pending'
      };
      await addDoc(collection(db, 'purchaseRequests'), newReq);
      showToast('🚀 تم إرسال طلب الشراء للمراجعة!');
      setSelectedLessonForBuy(null);
      setSenderPhoneInput('');
    }
  };

  const handleApprovePayment = async (req: PurchaseRequest) => {
    await updateDoc(doc(db, 'purchaseRequests', req.id), { status: 'approved' });

    const userRef = doc(db, 'users', req.userId);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const currentUnlocked = userSnap.data().unlockedLessonIds || [];
      const updatedUnlocked = Array.from(new Set([...currentUnlocked, req.lessonId]));
      await updateDoc(userRef, { unlockedLessonIds: updatedUnlocked });
    }

    showToast(`✓ تم فتح الحصة للطالب (${req.studentName})!`);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatText.trim() || !selectedChatTeacherId) return;

    const msg = {
      teacherId: selectedChatTeacherId,
      senderName: userRole === 'teacher' ? currentTeacher?.name || 'المستر' : currentUser?.name || 'طالب',
      text: newChatText,
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      createdAt: Date.now()
    };

    await addDoc(collection(db, 'chatMessages'), msg);
    setNewChatText('');
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentTeacher?.status !== 'approved') {
      showToast('⚠️ حسابك قيد المراجعة والموافقة من المالك!');
      return;
    }
    if (!newTitle || !newVideoUrl.trim()) {
      showToast('⚠️ يرجى كتابة عنوان ورابط فيديو الحصة!');
      return;
    }

    const created = {
      title: newTitle,
      teacher: currentTeacher.name,
      teacherId: currentTeacher.id,
      subject: newSubject,
      grade: newGrade,
      price: Number(newPrice) || 0,
      originalPrice: (Number(newPrice) || 0) + 30,
      videoUrl: newVideoUrl.trim(),
      thumbnailUrl: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80'
    };

    await addDoc(collection(db, 'lessons'), created);
    setNewTitle('');
    setNewVideoUrl('');
    showToast('🚀 تم نشر الحصة أونلاين بنجاح!');
  };

  const handleDeleteLesson = async (id: string) => {
    await deleteDoc(doc(db, 'lessons', id));
    if (activeLesson?.id === id) setActiveLesson(null);
    showToast('🗑️ تم حذف الحصة.');
  };

  const categories = ['الكل', 'كورسات', 'دراسات', 'علوم', 'رياضيات', 'لغة عربية', 'لغة إنجليزية'];

  const filteredLessons = lessons.filter(lesson => {
    const matchesSearch = lesson.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          lesson.teacher.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'الكل' || lesson.subject === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const totalApprovedSales = purchaseRequests
    .filter(r => r.status === 'approved')
    .reduce((acc, curr) => acc + curr.price, 0);

  // ----------------------------------------------------
  // 5. ثيمات الألوان والواجهة العصريّة (أسلوب بسطتهالك)
  // ----------------------------------------------------
  const isDark = themeMode === 'dark';
  const theme = {
    bg: isDark ? 'bg-[#0b0f19] text-[#f8fafc]' : 'bg-[#f4f7fb] text-[#0f172a]',
    card: isDark ? 'bg-[#131b2e]/80 border-[#1e293b] backdrop-blur-xl' : 'bg-white/90 border-slate-200/80 shadow-sm backdrop-blur-xl',
    cardInner: isDark ? 'bg-[#1c2640] border-[#2d3a5e]' : 'bg-slate-50 border-slate-200/60',
    header: isDark ? 'bg-[#0b0f19]/80 border-[#1e293b]' : 'bg-white/80 border-slate-200/80 shadow-sm',
    input: isDark ? 'bg-[#182238] border-[#2d3a5e] text-white focus:border-indigo-500' : 'bg-white border-slate-300 text-slate-900 focus:border-indigo-500',
    subText: isDark ? 'text-slate-400' : 'text-slate-500'
  };

  return (
    <div className={`min-h-screen font-sans text-base transition-colors duration-300 ${theme.bg}`} dir="rtl">
      
      {/* 🔔 الإشعارات العائمة (Toast) */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-indigo-600 text-white px-8 py-3.5 rounded-full shadow-2xl font-bold border border-indigo-400 animate-bounce text-sm md:text-base">
          {toastMessage}
        </div>
      )}

      {/* 📣 الشريط العلوي العصري */}
      <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-600 text-white text-xs md:text-sm font-medium py-2.5 px-4 text-center flex justify-center items-center gap-3 shadow-sm">
        <span>🎓 منصة النخبة التعليمية - تجربة تعلّم رقمية متطورة وسلسة 🚀</span>
      </div>

      {/* 🔴 1. شاشات الدخول والتسجيل بستايل عصري عريض */}
      {!userRole ? (
        <div className="min-h-[90vh] flex items-center justify-center p-4 relative">
          
          <div className={`max-w-xl w-full p-8 md:p-10 rounded-3xl border shadow-2xl relative overflow-hidden transition-all ${theme.card}`}>
            
            <button
              onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
              className="absolute top-6 left-6 p-2.5 rounded-2xl bg-slate-800/10 hover:bg-slate-800/20 text-xs font-bold transition border border-slate-700/20"
            >
              {isDark ? '☀️ فاتح' : '🌙 داكن'}
            </button>

            <div className="text-center mb-10 mt-2">
              <div className="w-20 h-20 bg-gradient-to-tr from-indigo-600 to-sky-400 rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-indigo-500/20 border border-white/20">
                <span className="text-4xl">📚</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-blue-300 to-sky-400 bg-clip-text text-transparent">
                منصة النخبة
              </h1>
              <p className={`text-sm mt-2 font-medium ${theme.subText}`}>تعلم بسهولة مع أكفأ المدرسين أونلاين</p>
            </div>

            <div className={`flex p-1.5 rounded-2xl mb-8 border text-center text-xs md:text-sm font-bold ${theme.cardInner}`}>
              <button
                type="button"
                onClick={() => setUserRole(null)}
                className="flex-1 py-3 rounded-xl bg-indigo-600 text-white shadow-md transition-all"
              >
                👨‍🎓 بوابة الطلاب
              </button>
              <button
                type="button"
                onClick={() => setUserRole('teacher')}
                className={`flex-1 py-3 rounded-xl transition-all ${theme.subText}`}
              >
                👨‍🏫 بوابة المعلمين
              </button>
            </div>

            <form onSubmit={handleStudentAuth} className="space-y-4">
              <div className="flex justify-center gap-8 mb-4 text-xs md:text-sm font-bold border-b border-slate-700/20 pb-3">
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className={`pb-1 transition-all ${authMode === 'register' ? 'text-indigo-400 font-black border-b-2 border-indigo-500' : theme.subText}`}
                >
                  حساب جديد ✨
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`pb-1 transition-all ${authMode === 'login' ? 'text-indigo-400 font-black border-b-2 border-indigo-500' : theme.subText}`}
                >
                  تسجيل دخول
                </button>
              </div>

              {authMode === 'register' && (
                <div>
                  <label className={`text-xs md:text-sm font-semibold mb-1.5 block ${theme.subText}`}>الاسم الثلاثي</label>
                  <input
                    type="text"
                    placeholder="مثال: أحمد محمد علي"
                    value={inputName}
                    onChange={(e) => setInputName(e.target.value)}
                    className={`w-full border rounded-2xl px-5 py-3.5 text-sm transition-all focus:outline-none ${theme.input}`}
                    required
                  />
                </div>
              )}

              <div>
                <label className={`text-xs md:text-sm font-semibold mb-1.5 block ${theme.subText}`}>رقم الموبايل</label>
                <input
                  type="tel"
                  placeholder="010XXXXXXXX"
                  value={inputPhone}
                  onChange={(e) => setInputPhone(e.target.value)}
                  className={`w-full border rounded-2xl px-5 py-3.5 text-sm transition-all focus:outline-none ${theme.input}`}
                  required
                />
              </div>

              <div>
                <label className={`text-xs md:text-sm font-semibold mb-1.5 block ${theme.subText}`}>كلمة السر</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={inputPassword}
                  onChange={(e) => setInputPassword(e.target.value)}
                  className={`w-full border rounded-2xl px-5 py-3.5 text-sm transition-all focus:outline-none ${theme.input}`}
                  required
                />
              </div>

              {authMode === 'register' && (
                <div>
                  <label className={`text-xs md:text-sm font-semibold mb-1.5 block ${theme.subText}`}>الصف الدراسي</label>
                  <select
                    value={inputGrade}
                    onChange={(e) => setInputGrade(e.target.value)}
                    className={`w-full border rounded-2xl px-5 py-3.5 text-sm transition-all focus:outline-none ${theme.input}`}
                  >
                    <option>الصف الأول الاعدادي</option>
                    <option>الصف الثاني الاعدادي</option>
                    <option>الصف الثالث الاعدادي</option>
                  </select>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-indigo-600/30 text-sm md:text-base mt-4"
              >
                {authMode === 'register' ? 'إنشاء الحساب وبدء التعلم 🚀' : 'دخول المنصة 🚀'}
              </button>
            </form>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setShowSecretOwnerModal(true)}
                className="w-3.5 h-3.5 rounded-full bg-slate-500/20 hover:bg-indigo-500/50 transition-all cursor-pointer opacity-40 hover:opacity-100"
              ></button>
            </div>

          </div>
        </div>
      ) : userRole === 'teacher' && !currentTeacher ? (
        /* تسجيل/دخول المدرس بستايل أنيق */
        <div className="min-h-[85vh] flex items-center justify-center p-4">
          <div className={`max-w-lg w-full border p-8 md:p-10 rounded-3xl shadow-2xl ${theme.card}`}>
            <h2 className="text-2xl font-bold mb-6 text-center text-indigo-400">انضمام / تسجيل المعلمين</h2>
            <form onSubmit={handleTeacherAuth} className="space-y-4">
              <div>
                <label className={`text-xs md:text-sm mb-1.5 block ${theme.subText}`}>الاسم الكامل واللقب</label>
                <input
                  type="text"
                  placeholder="أ. أحمد فاروق"
                  value={teacherNameInput}
                  onChange={(e) => setTeacherNameInput(e.target.value)}
                  className={`w-full border rounded-2xl px-5 py-3.5 text-sm focus:outline-none ${theme.input}`}
                  required
                />
              </div>
              <div>
                <label className={`text-xs md:text-sm mb-1.5 block ${theme.subText}`}>المادة والتخصص</label>
                <input
                  type="text"
                  placeholder="مثال: علوم وفيزياء"
                  value={teacherSubjectInput}
                  onChange={(e) => setTeacherSubjectInput(e.target.value)}
                  className={`w-full border rounded-2xl px-5 py-3.5 text-sm focus:outline-none ${theme.input}`}
                  required
                />
              </div>
              <div>
                <label className={`text-xs md:text-sm mb-1.5 block ${theme.subText}`}>رابط الصورة الشخصية (اختياري)</label>
                <input
                  type="text"
                  placeholder="https://..."
                  value={teacherAvatarUrlInput}
                  onChange={(e) => setTeacherAvatarUrlInput(e.target.value)}
                  className={`w-full border rounded-2xl px-5 py-3.5 text-sm focus:outline-none ${theme.input}`}
                />
              </div>
              <div>
                <label className={`text-xs md:text-sm mb-1.5 block ${theme.subText}`}>نبذة تعريفيّة للطلاب (Bio)</label>
                <textarea
                  placeholder="اكتب خبراتك وأسلوبك الشيق في الشرح..."
                  value={teacherBioInput}
                  onChange={(e) => setTeacherBioInput(e.target.value)}
                  className={`w-full border rounded-2xl p-4 text-sm focus:outline-none ${theme.input}`}
                  rows={3}
                />
              </div>
              <button 
                type="submit" 
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl text-sm md:text-base transition-all shadow-lg shadow-indigo-600/30"
              >
                تقديم الطلب / الدخول 🚀
              </button>
              <button type="button" onClick={() => setUserRole(null)} className={`w-full text-xs text-center block pt-2 ${theme.subText}`}>الرجوع للخلف</button>
            </form>
          </div>
        </div>
      ) : (
        /* 2. الواجهة الرئيسية الكاملة المفتوحة على ستايل بسطتهالك */
        <div className="min-h-screen">
          
          {/* Header متطور وشفاف */}
          <header className={`sticky top-0 z-40 backdrop-blur-2xl border-b px-6 md:px-12 py-4 flex justify-between items-center transition-all ${theme.header}`}>
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 bg-gradient-to-tr from-indigo-600 to-sky-400 rounded-2xl flex items-center justify-center text-white font-bold text-2xl shadow-md shadow-indigo-500/20">
                🎓
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-blue-300 to-sky-400 bg-clip-text text-transparent">
                  منصة النخبة
                </h2>
                <p className="text-[10px] text-indigo-400/80 font-semibold tracking-wider uppercase">Elite Academy</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setThemeMode(isDark ? 'light' : 'dark')}
                className={`p-2.5 rounded-2xl border text-xs font-bold transition-all hover:scale-105 ${theme.cardInner}`}
              >
                {isDark ? '☀️ فاتح' : '🌙 داكن'}
              </button>

              <div className={`border px-4 py-2 rounded-2xl text-xs md:text-sm flex items-center gap-2.5 ${theme.cardInner}`}>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-bold">
                  {userRole === 'owner' ? '👑 المالك' : userRole === 'teacher' ? `👨‍🏫 ${currentTeacher?.name}` : `👨‍🎓 ${currentUser?.name}`}
                </span>
              </div>
              <button
                onClick={() => { setUserRole(null); setCurrentUser(null); setCurrentTeacher(null); setAdminPassInput(''); }}
                className={`text-xs md:text-sm px-4 py-2 rounded-2xl border transition-all hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30 ${theme.cardInner}`}
              >
                خروج
              </button>
            </div>
          </header>

          <main className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-12">

            {/* 👑 لوحة تحكم المالك بستايل كروت متناسقة */}
            {userRole === 'owner' && (
              <div className={`border p-6 md:p-8 rounded-3xl space-y-8 shadow-2xl ${theme.card}`}>
                <div className="flex justify-between items-center border-b border-slate-700/20 pb-4">
                  <h3 className="text-xl font-black text-indigo-400 flex items-center gap-2">
                    <span>👑</span> لوحة إدارة المالك والاشتراكات
                  </h3>
                  <div className="text-xs md:text-sm bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-xl text-indigo-400 font-bold">
                    عمولة المنصة: {platformCommission}%
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={`p-5 rounded-2xl border ${theme.cardInner}`}>
                    <p className={`text-xs font-semibold ${theme.subText}`}>إجمالي المبيعات المؤكدة</p>
                    <p className="text-2xl md:text-3xl font-black text-emerald-400 mt-1">{totalApprovedSales} ج.م</p>
                  </div>
                  <div className={`p-5 rounded-2xl border ${theme.cardInner}`}>
                    <p className={`text-xs font-semibold ${theme.subText}`}>رقم فودافون كاش المخصص للاستلام</p>
                    <input
                      type="text"
                      value={vodafoneCashNumber}
                      onChange={(e) => setVodafoneCashNumber(e.target.value)}
                      className={`border text-sm rounded-xl p-2.5 mt-2 w-full font-mono font-bold ${theme.input}`}
                    />
                  </div>
                </div>

                {/* المدرسين المسجلين */}
                <div>
                  <h4 className="text-base font-bold text-indigo-400 mb-4">👨‍🏫 قائمة المعلمين المسجلين:</h4>
                  {teachers.length === 0 ? (
                    <p className={`text-xs ${theme.subText}`}>لا يوجد معلمون مسجلون حالياً.</p>
                  ) : (
                    <div className="space-y-3">
                      {teachers.map(t => (
                        <div key={t.id} className={`p-5 rounded-2xl border flex flex-col md:flex-row justify-between items-center gap-4 ${theme.cardInner}`}>
                          <div className="flex items-center gap-4">
                            <img src={t.avatarUrl} alt={t.name} className="w-14 h-14 rounded-2xl object-cover border-2 border-indigo-500/30" />
                            <div>
                              <span className="font-bold text-base">{t.name}</span> <span className="text-xs text-indigo-400 font-semibold">({t.subject})</span>
                              <p className={`text-xs mt-1 ${theme.subText}`}>{t.bio}</p>
                              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full mt-2 inline-block ${t.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
                                {t.status === 'approved' ? '✓ حساب معتمد' : '⏳ قيد المراجعة والقبول'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {t.status === 'pending' && (
                              <button
                                onClick={() => handleApproveTeacher(t.id)}
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md"
                              >
                                موافقة وقبول المعلم ✓
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteTeacher(t.id)}
                              className="bg-red-500/10 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/20 font-bold text-xs px-4 py-2.5 rounded-xl transition-all"
                            >
                              حذف البروفايل 🗑️
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* طلبات الشراء */}
                <div>
                  <h4 className="text-base font-bold text-indigo-400 mb-4">💳 طلبات التحويل المالية (فودافون كاش):</h4>
                  {purchaseRequests.length === 0 ? (
                    <p className={`text-xs ${theme.subText}`}>لا توجد طلبات تحويل معلقة.</p>
                  ) : (
                    <div className="space-y-3">
                      {purchaseRequests.map(req => (
                        <div key={req.id} className={`p-5 rounded-2xl border flex flex-col md:flex-row justify-between md:items-center gap-4 text-xs md:text-sm ${theme.cardInner}`}>
                          <div>
                            الطالب: <span className="font-bold text-indigo-400">{req.studentName}</span> ({req.studentPhone}) — طلب شراء <span className="text-emerald-400 font-bold">{req.lessonTitle}</span> بسعر ({req.price} ج.م)
                            <p className={`text-xs mt-1 font-mono ${theme.subText}`}>رقم المحفظة المحول منها: {req.senderPhone}</p>
                          </div>
                          {req.status === 'pending' ? (
                            <button
                              onClick={() => handleApprovePayment(req)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs md:text-sm transition-all shadow-md"
                            >
                              تأكيد وفتح الحصة للطالب ✓
                            </button>
                          ) : (
                            <span className="text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-3 py-1 rounded-xl">✓ مفعلة للطالب</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 👨‍🏫 لوحة المعلم بستايل سلس وعريض */}
            {userRole === 'teacher' && currentTeacher && (
              <div className="space-y-8">
                {currentTeacher.status === 'pending' ? (
                  <div className="p-6 bg-amber-500/10 border border-amber-500/30 rounded-3xl text-amber-300 text-sm text-center font-bold shadow-lg">
                    ⏳ أهلاً بك يا مستر! حسابك قيد المراجعة من قِبل المالك المباشر. فور الاعتماد ستتمكن من نشر الدروس وإطلاق البث المباشر.
                  </div>
                ) : (
                  <>
                    {/* إطلاق بث مباشر */}
                    <div className={`border p-8 rounded-3xl shadow-xl space-y-4 bg-gradient-to-r from-indigo-950/40 via-blue-950/30 to-slate-900/40 ${theme.card}`}>
                      <div>
                        <h3 className="text-xl font-bold text-indigo-400 flex items-center gap-2">
                          <span>🔴</span> إطلاق بث مباشر أونلاين (Live Class)
                        </h3>
                        <p className={`text-xs md:text-sm mt-1.5 ${theme.subText}`}>ضع رابط البث المباشر (مثل رابط يوتيوب لايف) ليتم إطلاقه للطلاب داخل المنصة فوراً.</p>
                      </div>
                      <div className="flex flex-col md:flex-row gap-3">
                        <input
                          type="text"
                          placeholder="ضع رابط البث المباشر هنا..."
                          value={liveStreamInputUrl}
                          onChange={(e) => setLiveStreamInputUrl(e.target.value)}
                          className={`flex-1 border text-sm rounded-2xl p-4 focus:outline-none ${theme.input}`}
                        />
                        <button
                          onClick={() => {
                            if (liveStreamInputUrl.trim()) {
                              setActiveLiveUrl(liveStreamInputUrl.trim());
                              showToast('🚀 تم إطلاق البث المباشر على المنصة!');
                            }
                          }}
                          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-8 py-4 rounded-2xl text-sm transition-all shadow-lg shadow-indigo-600/30 whitespace-nowrap"
                        >
                          إطلاق البث المباشر 🚀
                        </button>
                      </div>
                    </div>

                    {/* إضافة حصة جديدة */}
                    <div className={`border p-8 rounded-3xl shadow-2xl ${theme.card}`}>
                      <h3 className="text-xl font-bold text-indigo-400 mb-6">🎬 رفع وتنظيم حصة جديدة</h3>
                      <form onSubmit={handleAddLesson} className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div>
                          <label className={`text-xs font-semibold block mb-1.5 ${theme.subText}`}>عنوان الحصة</label>
                          <input
                            type="text"
                            placeholder="مثال: شرح درس النحو الشامل"
                            value={newTitle}
                            onChange={(e) => setNewTitle(e.target.value)}
                            className={`w-full border text-sm rounded-2xl p-4 focus:outline-none ${theme.input}`}
                            required
                          />
                        </div>
                        <div>
                          <label className={`text-xs font-semibold block mb-1.5 ${theme.subText}`}>المادة الدراسية</label>
                          <select
                            value={newSubject}
                            onChange={(e) => setNewSubject(e.target.value)}
                            className={`w-full border text-sm rounded-2xl p-4 focus:outline-none ${theme.input}`}
                          >
                            {categories.filter(c => c !== 'الكل').map(cat => <option key={cat}>{cat}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className={`text-xs font-semibold block mb-1.5 ${theme.subText}`}>سعر الحصة (ج.م)</label>
                          <input
                            type="number"
                            placeholder="50"
                            value={newPrice}
                            onChange={(e) => setNewPrice(Number(e.target.value))}
                            className={`w-full border text-sm rounded-2xl p-4 font-bold focus:outline-none ${theme.input}`}
                            required
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={`text-xs font-semibold block mb-1.5 ${theme.subText}`}>رابط الفيديو (رابط يوتيوب غير مدرج Unlisted)</label>
                          <input
                            type="text"
                            placeholder="https://www.youtube.com/watch?v=..."
                            value={newVideoUrl}
                            onChange={(e) => setNewVideoUrl(e.target.value)}
                            className={`w-full border text-sm rounded-2xl p-4 focus:outline-none ${theme.input}`}
                            required
                          />
                        </div>
                        <div className="flex items-end">
                          <button 
                            type="submit" 
                            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl text-sm transition-all shadow-lg shadow-indigo-600/30"
                          >
                            نشر الحصة للطلاب 🚀
                          </button>
                        </div>
                      </form>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 🎥 شاشة البث المباشر الفخمة */}
            {activeLiveUrl && (
              <div className={`border rounded-3xl p-6 shadow-2xl relative overflow-hidden ${theme.card}`}>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-bold text-indigo-400 flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rounded-full bg-red-500 animate-ping"></span>
                    بث مباشر أونلاين شغال الآن
                  </h3>
                  <button
                    onClick={() => setActiveLiveUrl(null)}
                    className="bg-red-500/10 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/20 px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all"
                  >
                    إغلاق البث ✖
                  </button>
                </div>
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-2xl">
                  <iframe
                    src={getYouTubeEmbedUrl(activeLiveUrl)}
                    title="Live Stream"
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  ></iframe>
                </div>
              </div>
            )}

            {/* 👨‍🏫 عرض نخبة المدرسين المعتمدين بستايل كروت "بسطتهالك" */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl md:text-2xl font-black flex items-center gap-3">
                  <span>👨‍🏫</span> نخبة المعلمين المعتمدين
                </h3>
              </div>
              
              {teachers.filter(t => t.status === 'approved').length === 0 ? (
                <div className={`p-8 rounded-3xl border text-center ${theme.cardInner}`}>
                  <p className={`text-sm ${theme.subText}`}>لا يوجد معلمون معتمدون حالياً.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {teachers.filter(t => t.status === 'approved').map(t => (
                    <div key={t.id} className={`p-6 rounded-3xl border flex items-center gap-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${theme.cardInner}`}>
                      <img
                        src={t.avatarUrl}
                        alt={t.name}
                        onClick={() => setViewingTeacher(t)}
                        className="w-20 h-20 rounded-2xl object-cover border-2 border-indigo-500/30 shadow-md cursor-pointer hover:scale-105 transition-all"
                      />
                      <div className="flex-1 cursor-pointer" onClick={() => setViewingTeacher(t)}>
                        <h4 className="font-bold text-lg hover:text-indigo-400 transition-all">{t.name}</h4>
                        <p className="text-xs text-indigo-400 font-bold mt-0.5">{t.subject}</p>
                        <p className={`text-xs mt-2 line-clamp-2 ${theme.subText}`}>{t.bio}</p>
                      </div>
                      <button
                        onClick={() => setSelectedChatTeacherId(t.id)}
                        className="bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 text-xs px-3.5 py-2.5 rounded-xl font-bold hover:bg-indigo-600 hover:text-white transition-all whitespace-nowrap"
                      >
                        شات 💬
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 💬 قسم الشات والأسئلة الحي مع المعلم */}
            <div className={`border rounded-3xl p-6 md:p-8 shadow-xl ${theme.card}`}>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700/20 pb-5 mb-6">
                <h3 className="text-lg md:text-xl font-bold flex items-center gap-2">
                  <span>💬</span> الأسئلة والاستفسارات المباشرة مع المعلم:
                </h3>
                {teachers.filter(t => t.status === 'approved').length > 0 && (
                  <select
                    value={selectedChatTeacherId}
                    onChange={(e) => setSelectedChatTeacherId(e.target.value)}
                    className={`text-xs md:text-sm font-bold rounded-2xl px-4 py-2.5 border focus:outline-none ${theme.input}`}
                  >
                    {teachers.filter(t => t.status === 'approved').map(t => (
                      <option key={t.id} value={t.id}>{t.name} ({t.subject})</option>
                    ))}
                  </select>
                )}
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto p-4 border rounded-2xl mb-5 bg-black/10">
                {chatMessages
                  .filter(m => m.teacherId === selectedChatTeacherId)
                  .map(msg => (
                    <div key={msg.id} className={`p-4 rounded-2xl text-xs md:text-sm ${msg.senderName.includes('أ.') ? 'bg-indigo-950/40 border border-indigo-500/30' : theme.cardInner}`}>
                      <div className="flex justify-between font-bold mb-1.5">
                        <span className={msg.senderName.includes('أ.') ? 'text-indigo-400' : 'text-slate-300'}>{msg.senderName}</span>
                        <span className={`text-[10px] ${theme.subText}`}>{msg.time}</span>
                      </div>
                      <p className="leading-relaxed">{msg.text}</p>
                    </div>
                  ))}
              </div>

              <form onSubmit={handleSendMessage} className="flex gap-3">
                <input
                  type="text"
                  placeholder="اكتب سؤالك أو استفسارك هنا..."
                  value={newChatText}
                  onChange={(e) => setNewChatText(e.target.value)}
                  className={`flex-1 rounded-2xl p-4 text-xs md:text-sm border focus:outline-none ${theme.input}`}
                />
                <button type="submit" className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-7 py-4 rounded-2xl text-xs md:text-sm transition-all shadow-md shadow-indigo-600/20 whitespace-nowrap">
                  إرسال 🚀
                </button>
              </form>
            </div>

            {/* البحث الفاخر والتصنيفات */}
            <div className="space-y-6">
              <div className="relative max-w-3xl mx-auto">
                <input
                  type="text"
                  placeholder="🔍 ابحث عن حصة، مادة، أو أستاذ..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full border rounded-3xl px-8 py-5 text-base focus:outline-none focus:border-indigo-500 shadow-xl ${theme.input}`}
                />
              </div>

              <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-none justify-center">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-6 py-3 rounded-2xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
                      selectedCategory === cat
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : `${theme.cardInner} border hover:border-indigo-500/40`
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* مشغل الفيديو العريض المدمج */}
            {activeLesson && (
              <div className={`border rounded-3xl p-6 shadow-2xl relative ${theme.card}`}>
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-xl font-bold">{activeLesson.title}</h3>
                    <p className={`text-xs md:text-sm mt-1 ${theme.subText}`}>{activeLesson.teacher} • {activeLesson.subject}</p>
                  </div>
                  <button
                    onClick={() => setActiveLesson(null)}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs md:text-sm font-bold transition-all"
                  >
                    إغلاق المشغل ✖
                  </button>
                </div>

                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border shadow-inner">
                  <iframe
                    src={getYouTubeEmbedUrl(activeLesson.videoUrl)}
                    title={activeLesson.title}
                    className="w-full h-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  ></iframe>
                </div>
              </div>
            )}

            {/* شبكة الحصص والمحاضرات المصممة بستايل "بسطتهالك" */}
            <div>
              <h3 className="text-xl md:text-2xl font-black mb-8 flex items-center gap-3">
                <span>📚</span> الحصص والمحاضرات المتوفرة
              </h3>

              {filteredLessons.length === 0 ? (
                <div className={`p-10 rounded-3xl border text-center ${theme.cardInner}`}>
                  <p className={`text-sm ${theme.subText}`}>لا توجد حصص مرفوعة متطابقة مع البحث.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {filteredLessons.map((lesson) => {
                    const isUnlockedForThisStudent = 
                      currentUser?.unlockedLessonIds?.includes(lesson.id) || 
                      userRole === 'owner' || 
                      userRole === 'teacher';

                    return (
                      <div
                        key={lesson.id}
                        className={`border rounded-3xl overflow-hidden hover:border-indigo-500/50 transition-all duration-300 flex flex-col justify-between shadow-lg hover:shadow-2xl relative group ${theme.card}`}
                      >
                        <div className="relative h-48 w-full overflow-hidden bg-slate-900">
                          <img src={lesson.thumbnailUrl} alt={lesson.title} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"></div>
                          <span className="absolute top-4 right-4 bg-indigo-600/90 backdrop-blur-md text-white text-[11px] font-bold px-3.5 py-1.5 rounded-full shadow-md">
                            {lesson.subject}
                          </span>
                        </div>

                        {userRole === 'owner' && (
                          <button
                            onClick={() => handleDeleteLesson(lesson.id)}
                            className="absolute top-4 left-4 bg-red-600 text-white px-3 py-1 rounded-xl text-xs font-bold z-10 shadow-md"
                          >
                            🗑️ مسح
                          </button>
                        )}

                        <div className="p-6 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex justify-between items-start mb-3">
                              <span className={`text-xs font-medium ${theme.subText}`}>{lesson.grade}</span>
                              <span className="text-sm font-black text-indigo-400 bg-indigo-500/10 px-3 py-1 rounded-xl border border-indigo-500/20">
                                {lesson.price} ج.م
                              </span>
                            </div>

                            <h4 className="font-bold text-lg mb-2 leading-snug group-hover:text-indigo-400 transition-all">{lesson.title}</h4>
                            <p className={`text-xs ${theme.subText}`}>المعلم: <span className="font-semibold text-slate-300">{lesson.teacher}</span></p>
                          </div>

                          <div className="mt-6 pt-4 border-t border-slate-700/20">
                            {isUnlockedForThisStudent ? (
                              <button
                                onClick={() => setActiveLesson(lesson)}
                                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3.5 rounded-2xl text-xs md:text-sm transition-all shadow-md shadow-indigo-600/30"
                              >
                                مشاهدة الحصة الآن 🎬
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedLessonForBuy(lesson)}
                                className={`w-full hover:bg-indigo-600 hover:text-white border font-bold py-3.5 rounded-2xl text-xs md:text-sm transition-all flex items-center justify-center gap-2 ${theme.cardInner}`}
                              >
                                <span>🔒</span> شراء الحصة ({lesson.price} ج.م)
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* نافذة الشراء بـ فودافون كاش */}
            {selectedLessonForBuy && (
              <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50">
                <div className={`p-8 rounded-3xl max-w-md w-full space-y-5 border shadow-2xl ${theme.card}`}>
                  <div className="flex justify-between items-center border-b border-slate-700/20 pb-4">
                    <h3 className="text-lg font-bold">تفعيل الحصة عبر فودافون كاش</h3>
                    <button onClick={() => setSelectedLessonForBuy(null)} className="text-sm">✖</button>
                  </div>

                  <div className={`p-5 rounded-2xl border text-xs md:text-sm space-y-2.5 ${theme.cardInner}`}>
                    <p>الحصة: <span className="font-bold">{selectedLessonForBuy.title}</span></p>
                    <p>السعر: <span className="font-bold text-indigo-400">{selectedLessonForBuy.price} جنيه مصري</span></p>
                    <div className="p-4 bg-indigo-600/10 border border-indigo-600/20 rounded-2xl text-xs text-indigo-400">
                      حول المبلغ المطلوب على الرقم:
                      <p className="text-xl font-black mt-1 dir-ltr text-center font-mono">{vodafoneCashNumber}</p>
                    </div>
                  </div>

                  <form onSubmit={handleSendPayment} className="space-y-4">
                    <div>
                      <label className={`text-xs font-semibold mb-1.5 block ${theme.subText}`}>رقم المحفظة التي حولت منها:</label>
                      <input
                        type="tel"
                        placeholder="010XXXXXXXX"
                        value={senderPhoneInput}
                        onChange={(e) => setSenderPhoneInput(e.target.value)}
                        className={`w-full border rounded-2xl p-4 text-sm ${theme.input}`}
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-4 rounded-2xl text-sm transition-all shadow-lg shadow-indigo-600/30"
                    >
                      إرسال طلب التأكيد 🚀
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* نافذة عرض بروفايل المستر */}
            {viewingTeacher && (
              <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50">
                <div className={`p-8 rounded-3xl max-w-md w-full text-center space-y-5 border shadow-2xl ${theme.card}`}>
                  <img src={viewingTeacher.avatarUrl} alt={viewingTeacher.name} className="w-28 h-28 rounded-3xl object-cover mx-auto border-4 border-indigo-500 shadow-2xl" />
                  <div>
                    <h3 className="text-2xl font-bold">{viewingTeacher.name}</h3>
                    <p className="text-xs text-indigo-400 font-bold mt-1">{viewingTeacher.subject}</p>
                  </div>
                  <p className={`text-xs text-right p-4 rounded-2xl border leading-relaxed ${theme.cardInner}`}>{viewingTeacher.bio}</p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => { setSelectedChatTeacherId(viewingTeacher.id); setViewingTeacher(null); }}
                      className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-2xl text-xs md:text-sm transition-all"
                    >
                      مراسلة المعلم 💬
                    </button>
                    <button
                      onClick={() => setViewingTeacher(null)}
                      className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-3 rounded-2xl text-xs font-bold transition-all"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            )}

          </main>
        </div>
      )}

      {/* 🔐 المدخل السري للمالك */}
      {showSecretOwnerModal && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className={`p-8 rounded-3xl max-w-sm w-full space-y-4 border shadow-2xl ${theme.card}`}>
            <h3 className="text-lg font-black text-indigo-400 text-center">بوابة المالك السرية</h3>
            <form onSubmit={handleOwnerLogin} className="space-y-4">
              <input
                type="password"
                placeholder="رمز المرور السرّي"
                value={adminPassInput}
                onChange={(e) => setAdminPassInput(e.target.value)}
                className={`w-full border rounded-2xl p-4 text-sm focus:outline-none ${theme.input}`}
                required
              />
              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3.5 rounded-2xl text-sm transition-all shadow-lg shadow-indigo-600/30"
              >
                دخول الأدمن 👑
              </button>
              <button
                type="button"
                onClick={() => setShowSecretOwnerModal(false)}
                className={`w-full text-xs text-center block ${theme.subText}`}
              >
                إلغاء
              </button>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}