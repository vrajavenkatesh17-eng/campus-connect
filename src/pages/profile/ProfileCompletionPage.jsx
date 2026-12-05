/**
 * Campus Connect — FXEC Autonomous Event Management System
 * Designed & built by Krish & Ihsan. All Rights Reserved.
 *
 * S-M.4 ONBOARDING (First Login Flow)
 * Blocks the app until completed, resumable.
 * Steps:
 * 1. Confirm identity: Google avatar, name & ID suggestions from S-B (user edits and confirms, nothing silently auto-saved)
 * 2. Academic: department (AppSelect), year (1-4), register number validated by pattern from app_settings, optional phone;
 *    coordinators/admins instead provide designation and department
 * 3. Agreements: Terms and Privacy checkboxes with links opening in a modal dialog, stored in consents table
 * 4. Done -> role Home with Lanyard drop-in
 * Strictly enforces: user can NEVER alter their own role here.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAppSettings } from '../../hooks/useAppSettings';
import { profileService } from '../../services/profileService';
import { supabase } from '../../services/supabase';
import { useToast } from '../../context/ToastContext';
import {
  cleanFullName,
  getFirstWordOfCleanName,
  validateNickname,
  NICKNAME_MAX_LENGTH,
} from '../../utils/nickname';
import PageContainer from '../../components/common/PageContainer';
import PageHeader from '../../components/common/PageHeader';
import Card, { CardContent } from '../../components/common/Card';
import AppButton from '../../components/app/AppButton';
import AppSelect from '../../components/app/AppSelect';
import Input from '../../components/common/Input';
import Badge from '../../components/common/Badge';
import Spinner from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import { PageEnter } from '../../components/motion';
import {
  GraduationCap,
  Building2,
  Calendar,
  Phone,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  FileText,
  User,
  ArrowRight,
  ArrowLeft,
  Briefcase,
  Lock,
} from 'lucide-react';

export default function ProfileCompletionPage() {
  const { user, profile, role, refreshProfile } = useAuth();
  const { termsVersion, privacyVersion, registerNumberPattern } = useAppSettings();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Identity, 2: Academic/Role, 3: Agreements, 4: Done

  // Form State
  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [year, setYear] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [designation, setDesignation] = useState('');
  const nicknameTouchedRef = useRef(false);

  // Agreements State
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const [isLoadingDepts, setIsLoadingDepts] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const isFacultyOrAdmin = role === 'coordinator' || role === 'admin';

  // Load departments
  useEffect(() => {
    let isMounted = true;
    profileService
      .getDepartments()
      .then((data) => {
        if (isMounted) {
          setDepartments(data || []);
          setIsLoadingDepts(false);
        }
      })
      .catch((err) => {
        console.warn('Error fetching departments:', err);
        if (isMounted) setIsLoadingDepts(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // Parse Google profile metadata & suggestions
  useEffect(() => {
    const rawName = user?.user_metadata?.full_name || profile?.name || '';
    // Detect trailing roll number token like "25CSR101" or "2024101001" in Google Display Name
    const idMatch = rawName.match(/[\s\-_(]+([0-9]{2,12}[A-Z0-9]*)\)?$/i);

    let detectedId = '';
    if (idMatch) {
      detectedId = idMatch[1].toUpperCase();
    }
    const cleanInitialName = cleanFullName(rawName, profile?.register_number || detectedId);

    if (profile) {
      const resolvedName = profile.name
        ? cleanFullName(profile.name, profile.register_number || detectedId) || profile.name
        : cleanInitialName || '';
      setName(resolvedName);
      if (profile.nickname) {
        setNickname(profile.nickname);
        nicknameTouchedRef.current = true;
      } else if (!nicknameTouchedRef.current) {
        setNickname(getFirstWordOfCleanName(resolvedName, profile.register_number || detectedId));
      }
      if (profile.department_id) setDepartmentId(profile.department_id);
      if (profile.year) setYear(profile.year.toString());
      if (profile.register_number) {
        setRegisterNumber(profile.register_number);
      } else if (detectedId) {
        setRegisterNumber(detectedId);
      }
      if (profile.phone) setPhone(profile.phone);
      if (profile.designation) setDesignation(profile.designation);
    } else {
      if (cleanInitialName) {
        setName(cleanInitialName);
        if (!nicknameTouchedRef.current) {
          setNickname(getFirstWordOfCleanName(cleanInitialName, detectedId));
        }
      }
      if (detectedId) setRegisterNumber(detectedId);
    }
  }, [profile, user]);

  // Validation per step
  const validateStep1 = () => {
    const errors = {};
    if (!name.trim()) errors.name = 'Full name is required.';
    const nickCheck = validateNickname(nickname);
    if (!nickCheck.valid) {
      errors.nickname = nickCheck.error;
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep2 = () => {
    const errors = {};
    if (!departmentId) errors.departmentId = 'Please select your academic department.';

    if (!isFacultyOrAdmin) {
      if (!year) errors.year = 'Please select your current year of study.';
      if (!registerNumber.trim()) {
        errors.registerNumber = 'College register / roll number is required.';
      } else if (registerNumberPattern) {
        try {
          const regex = new RegExp(registerNumberPattern);
          if (!regex.test(registerNumber.trim())) {
            errors.registerNumber = `Register number must match institutional pattern (${registerNumberPattern}).`;
          }
        } catch {
          // If regex fails compilation, accept alphanumeric >= 6
          if (registerNumber.trim().length < 6) {
            errors.registerNumber = 'Register number must be at least 6 characters.';
          }
        }
      }
    } else {
      if (!designation.trim()) errors.designation = 'Faculty designation is required.';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep3 = () => {
    const errors = {};
    if (!agreeTerms) errors.agreeTerms = 'You must review and accept the Terms of Service.';
    if (!agreePrivacy) errors.agreePrivacy = 'You must review and accept the Privacy Policy.';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submission handler
  const handleCompleteOnboarding = async () => {
    if (!validateStep3()) return;

    setIsSubmitting(true);
    try {
      // 1. Update Profile (role is NOT modified here)
      const nickCheck = validateNickname(nickname);
      const updatePayload = {
        name: name.trim(),
        nickname: nickCheck.valid ? nickCheck.value : null,
        department_id: departmentId,
        phone: phone.trim() || null,
      };

      if (!isFacultyOrAdmin) {
        updatePayload.year = parseInt(year, 10);
        updatePayload.register_number = registerNumber.trim().toUpperCase();
      } else {
        updatePayload.designation = designation.trim();
      }

      await profileService.updateOwnProfile(user.id, updatePayload);

      // 2. Record Consents in consents table
      await supabase.from('consents').upsert({
        user_id: user.id,
        terms_version: termsVersion || '1.0.0',
        privacy_version: privacyVersion || '1.0.0',
        accepted_at: new Date().toISOString(),
      });

      await refreshProfile();
      setStep(4);
    } catch (err) {
      console.error('Onboarding completion error:', err);
      showToast(err.message || 'Failed to finalize profile.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Redirect to Role Home
  const handleProceedToHome = () => {
    const target = role === 'admin' ? '/admin' : role === 'coordinator' ? '/coordinator' : '/student';
    navigate(target, { replace: true });
  };

  const googleAvatar = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  return (
    <PageEnter className="py-12 sm:py-20 bg-bg min-h-[calc(100dvh-64px)] flex items-center justify-center">
      <PageContainer className="max-w-xl w-full space-y-6">
        <PageHeader
          title={
            step === 4
              ? 'Onboarding Complete!'
              : isFacultyOrAdmin
              ? 'Faculty Profile Setup'
              : 'Student Academic Onboarding'
          }
          subtitle={
            step === 4
              ? 'Your profile has been verified. Welcome to Campus Connect FXEC.'
              : `Step ${step} of 3: Please verify and confirm your official college details.`
          }
          badge={`Step ${step} of 3`}
          variant="public"
          className="text-center"
        />

        <Card className="border border-line bg-surface p-6 sm:p-8 rounded-[24px] shadow-xs space-y-6">
          {/* STEP 1: CONFIRM IDENTITY */}
          {step === 1 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="flex flex-col items-center text-center space-y-3 pb-4 border-b border-line">
                <div className="w-20 h-20 rounded-full border-2 border-primary/30 p-1 bg-surface-2 overflow-hidden shadow-xs">
                  {googleAvatar ? (
                    <img
                      src={googleAvatar}
                      alt={name || 'User'}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-primary-soft text-primary flex items-center justify-center">
                      <User className="w-8 h-8" />
                    </div>
                  )}
                </div>
                <div className="w-full min-w-0 max-w-full">
                  <Badge variant="primary" size="sm" className="font-mono text-xs max-w-full whitespace-normal break-all text-center">
                    {user?.email}
                  </Badge>
                  <p className="text-xs text-muted pt-1">
                    Authenticated via Google Single Sign-On
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink block">
                    Full Name (as registered in College records)
                  </label>
                  <Input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!nicknameTouchedRef.current) {
                        setNickname(getFirstWordOfCleanName(nextName, registerNumber));
                      }
                    }}
                    placeholder="Enter full name"
                    className="w-full"
                    error={formErrors.name}
                  />
                  <span className="text-xs text-muted block">
                    This official name will be printed on all participation certificates.
                  </span>
                </div>

                <div className="space-y-1">
                  <Input
                    label="What should we call you?"
                    type="text"
                    name="nickname"
                    value={nickname}
                    maxLength={NICKNAME_MAX_LENGTH}
                    onChange={(e) => {
                      nicknameTouchedRef.current = true;
                      const val = e.target.value;
                      setNickname(val);
                      const check = validateNickname(val);
                      setFormErrors((prev) => ({
                        ...prev,
                        nickname: check.valid ? undefined : check.error,
                      }));
                    }}
                    placeholder="e.g. Krish"
                    className="w-full"
                    error={formErrors.nickname}
                    helperText="Shown in your Home greeting (2–20 letters, e.g. Krish). Leave blank to use your first name."
                  />
                </div>
              </div>

              <div className="pt-2">
                <AppButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                  className="w-full justify-between"
                >
                  <span>Continue to Academic Details</span>
                  <ArrowRight className="w-4 h-4" />
                </AppButton>
              </div>
            </div>
          )}

          {/* STEP 2: ACADEMIC / ROLE DETAILS */}
          {step === 2 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="space-y-4">
                {/* Department Select */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink block">
                    Academic Department
                  </label>
                  {isLoadingDepts ? (
                    <div className="p-2.5 rounded-[12px] bg-surface-2 border border-line flex items-center gap-2 text-xs text-muted">
                      <Spinner size="sm" />
                      <span>Loading departments...</span>
                    </div>
                  ) : (
                    <AppSelect
                      value={departmentId}
                      onChange={(val) => setDepartmentId(val)}
                      placeholder="Select your department"
                      options={departments.map((d) => ({
                        value: d.id,
                        label: `${d.code} — ${d.name}`,
                      }))}
                      className="w-full"
                    />
                  )}
                  {formErrors.departmentId && (
                    <span className="text-xs text-danger block">{formErrors.departmentId}</span>
                  )}
                </div>

                {!isFacultyOrAdmin ? (
                  <>
                    {/* Year of Study */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-ink block">
                        Current Year of Study
                      </label>
                      <AppSelect
                        value={year}
                        onChange={(val) => setYear(val)}
                        placeholder="Select year"
                        options={[
                          { value: '1', label: '1st Year (Freshman)' },
                          { value: '2', label: '2nd Year (Sophomore)' },
                          { value: '3', label: '3rd Year (Junior)' },
                          { value: '4', label: '4th Year (Senior / Final)' },
                        ]}
                        className="w-full"
                      />
                      {formErrors.year && (
                        <span className="text-xs text-danger block">{formErrors.year}</span>
                      )}
                    </div>

                    {/* Register Number */}
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-ink block">
                        Official Roll / Register Number
                      </label>
                      <Input
                        type="text"
                        value={registerNumber}
                        onChange={(e) => setRegisterNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. 950722104001"
                        className="w-full font-mono uppercase"
                        error={formErrors.registerNumber}
                      />
                      <span className="text-xs text-muted block">
                        Validated against institutional registry format.
                      </span>
                    </div>
                  </>
                ) : (
                  /* Faculty Designation */
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-ink block">
                      Faculty Designation
                    </label>
                    <Input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Assistant Professor, Associate Professor, HOD"
                      className="w-full"
                      error={formErrors.designation}
                    />
                  </div>
                )}

                {/* Optional Phone */}
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-ink block">
                    Contact Phone Number (Optional)
                  </label>
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full font-mono"
                  />
                  <span className="text-xs text-muted block">
                    Used strictly for urgent venue cancellation or reminder SMS notifications.
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <AppButton
                  variant="secondary"
                  size="md"
                  onClick={() => setStep(1)}
                  className="gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </AppButton>
                <AppButton
                  variant="primary"
                  size="md"
                  onClick={() => {
                    if (validateStep2()) setStep(3);
                  }}
                  className="flex-1 justify-between"
                >
                  <span>Continue to Agreements</span>
                  <ArrowRight className="w-4 h-4" />
                </AppButton>
              </div>
            </div>
          )}

          {/* STEP 3: AGREEMENTS (TERMS & PRIVACY WITH MODALS) */}
          {step === 3 && (
            <div className="space-y-6 animate-in fade-in duration-200">
              <div className="p-4 rounded-[16px] bg-primary-soft/60 border border-primary/20 space-y-2 text-xs text-muted">
                <div className="flex items-center gap-2 font-bold text-ink">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span>Institutional Consents & Governance</span>
                </div>
                <p className="leading-relaxed">
                  To complete your onboarding, please review and accept our institutional policies governing session participation, QR code attendance verification, and academic integrity.
                </p>
              </div>

              <div className="space-y-4">
                {/* Terms Agreement Checkbox */}
                <div className="p-4 rounded-[14px] bg-surface-2 border border-line space-y-1.5">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreeTerms}
                      onChange={(e) => setAgreeTerms(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary border-line"
                    />
                    <span className="text-xs sm:text-sm text-ink leading-snug">
                      I have read and agree to the{' '}
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.preventDefault();
                          setTermsModalOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setTermsModalOpen(true);
                          }
                        }}
                        className="text-primary font-semibold hover:underline cursor-pointer"
                      >
                        Terms of Service (v{termsVersion || '1.0.0'})
                      </span>
                      .
                    </span>
                  </label>
                  {formErrors.agreeTerms && (
                    <span className="text-xs text-danger block pl-7">
                      {formErrors.agreeTerms}
                    </span>
                  )}
                </div>

                {/* Privacy Agreement Checkbox */}
                <div className="p-4 rounded-[14px] bg-surface-2 border border-line space-y-1.5">
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreePrivacy}
                      onChange={(e) => setAgreePrivacy(e.target.checked)}
                      className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary border-line"
                    />
                    <span className="text-xs sm:text-sm text-ink leading-snug">
                      I have read and agree to the{' '}
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.preventDefault();
                          setPrivacyModalOpen(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPrivacyModalOpen(true);
                          }
                        }}
                        className="text-primary font-semibold hover:underline cursor-pointer"
                      >
                        Privacy Policy (v{privacyVersion || '1.0.0'})
                      </span>
                      .
                    </span>
                  </label>
                  {formErrors.agreePrivacy && (
                    <span className="text-xs text-danger block pl-7">
                      {formErrors.agreePrivacy}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <AppButton
                  variant="secondary"
                  size="md"
                  onClick={() => setStep(2)}
                  className="gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </AppButton>
                <AppButton
                  variant="primary"
                  size="md"
                  disabled={isSubmitting || !agreeTerms || !agreePrivacy}
                  onClick={handleCompleteOnboarding}
                  className="flex-1 justify-between"
                >
                  {isSubmitting ? (
                    <>
                      <Spinner size="sm" />
                      <span>Saving Profile...</span>
                    </>
                  ) : (
                    <>
                      <span>Complete & Enter Portal</span>
                      <CheckCircle2 className="w-4 h-4" />
                    </>
                  )}
                </AppButton>
              </div>
            </div>
          )}

          {/* STEP 4: CELEBRATION / REDIRECT */}
          {step === 4 && (
            <div className="text-center space-y-6 py-6 animate-in zoom-in-95 duration-300">
              <div className="w-16 h-16 rounded-full bg-success-soft text-success border border-success/30 flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="font-serif font-bold text-2xl text-ink">
                  Welcome aboard, {nickname.trim() || getFirstWordOfCleanName(name, registerNumber) || name}!
                </h3>
                <p className="text-xs sm:text-sm text-muted max-w-sm mx-auto leading-relaxed">
                  Your academic profile and institutional consents have been logged. You are now authorized to explore sessions, reserve seats, and earn credentials.
                </p>
              </div>

              <div className="pt-2">
                <AppButton
                  variant="primary"
                  size="lg"
                  onClick={handleProceedToHome}
                  className="w-full justify-center gap-2"
                >
                  <span>Enter {role === 'admin' ? 'Admin' : role === 'coordinator' ? 'Coordinator' : 'Student'} Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </AppButton>
              </div>
            </div>
          )}
        </Card>

        {/* Terms Modal Dialog */}
        <Modal
          isOpen={termsModalOpen}
          onClose={() => setTermsModalOpen(false)}
          title={`Terms of Service (v${termsVersion || '1.0.0'})`}
        >
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs text-muted leading-relaxed">
            <p>
              Participation in Francis Xavier Engineering College autonomous guest lectures and symposiums constitutes a commitment to attend and adhere to physical venue codes of conduct.
            </p>
            <p>
              Live dynamic QR code attendance must be verified in person at the scheduled auditorium. Any reproduction, spoofing, or cross-device transmission of attendance QR codes will result in academic review.
            </p>
            <p>
              Digital certificates and skill activity points are awarded upon verified check-in and timely feedback submission.
            </p>
            <div className="pt-2">
              <AppButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setAgreeTerms(true);
                  setTermsModalOpen(false);
                }}
                className="w-full"
              >
                I Understand & Agree
              </AppButton>
            </div>
          </div>
        </Modal>

        {/* Privacy Modal Dialog */}
        <Modal
          isOpen={privacyModalOpen}
          onClose={() => setPrivacyModalOpen(false)}
          title={`Privacy Policy (v${privacyVersion || '1.0.0'})`}
        >
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 text-xs text-muted leading-relaxed">
            <p>
              Francis Xavier Engineering College collects your Google profile identity, academic batch, and event attendance check-ins to deliver verifiable credentials and co-curricular records.
            </p>
            <p>
              Feedback submissions are completely anonymized and cannot be viewed with student identifiers by coordinators or administrators.
            </p>
            <p>
              External certificate verification exposes only recipient name, event title, date, and issuer. Personal emails and register numbers remain confidential.
            </p>
            <div className="pt-2">
              <AppButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setAgreePrivacy(true);
                  setPrivacyModalOpen(false);
                }}
                className="w-full"
              >
                I Understand & Agree
              </AppButton>
            </div>
          </div>
        </Modal>
      </PageContainer>
    </PageEnter>
  );
}
