"""
Risk Score Explanation System
Provides detailed breakdowns of how risk scores are calculated
"""

from typing import Dict, List, Tuple, Optional
from dataclasses import dataclass


@dataclass
class RiskFactor:
    name: str
    value: float
    weight: float
    contribution: float
    description: str
    severity: str  # "low", "medium", "high", "critical"


class RiskExplainer:
    """Explains risk score calculations in detail"""
    
    @staticmethod
    def explain_risk_score(features: Dict, risk_score: float, model_contributions: Dict = None) -> Dict:
        """
        Generate comprehensive explanation of risk score
        
        Args:
            features: Input features dictionary
            risk_score: Calculated risk score (0-100)
            model_contributions: Optional contributions from ensemble models
            
        Returns:
            Dictionary with detailed explanation
        """
        factors = []
        total_contribution = 0
        
        # Time-based factors
        hour = features.get('hour', 12)
        day_of_week = features.get('day_of_week', 1)
        time_factor = RiskExplainer._analyze_time_risk(hour, day_of_week)
        factors.append(time_factor)
        total_contribution += time_factor.contribution
        
        # Password strength
        if features.get('event_type') == 'signup':
            pwd_strength = features.get('password_strength', 50)
            pwd_factor = RiskExplainer._analyze_password_risk(pwd_strength)
            factors.append(pwd_factor)
            total_contribution += pwd_factor.contribution
        
        # Login failures
        failures = features.get('failures', 0)
        failure_factor = RiskExplainer._analyze_failure_risk(failures)
        factors.append(failure_factor)
        total_contribution += failure_factor.contribution
        
        # IP address risk
        ip_octet = features.get('ip_octet', 127)
        ip_factor = RiskExplainer._analyze_ip_risk(ip_octet)
        factors.append(ip_factor)
        total_contribution += ip_factor.contribution
        
        # Account age
        account_age = features.get('account_age_days', 0)
        age_factor = RiskExplainer._analyze_account_age_risk(account_age, features.get('event_type'))
        factors.append(age_factor)
        total_contribution += age_factor.contribution
        
        # User agent analysis
        ua_length = features.get('ua_length', 0)
        is_mobile = features.get('is_mobile', 0)
        ua_factor = RiskExplainer._analyze_ua_risk(ua_length, is_mobile)
        factors.append(ua_factor)
        total_contribution += ua_factor.contribution
        
        # MFA status
        mfa_enabled = features.get('mfa_enabled', 0)
        mfa_factor = RiskExplainer._analyze_mfa_risk(mfa_enabled)
        factors.append(mfa_factor)
        total_contribution += mfa_factor.contribution
        
        # Normalize contributions to match risk score
        if total_contribution > 0:
            scale_factor = risk_score / total_contribution if total_contribution > 0 else 1
            for factor in factors:
                factor.contribution *= scale_factor
        
        # Determine overall risk level
        risk_level = RiskExplainer._determine_risk_level(risk_score)
        
        # Generate recommendations
        recommendations = RiskExplainer._generate_recommendations(factors, risk_score)
        
        return {
            "risk_score": round(risk_score, 2),
            "risk_level": risk_level,
            "factors": [
                {
                    "name": f.name,
                    "value": f.value,
                    "contribution": round(f.contribution, 2),
                    "description": f.description,
                    "severity": f.severity
                }
                for f in factors
            ],
            "top_contributors": sorted(
                [{"name": f.name, "contribution": round(f.contribution, 2)} for f in factors],
                key=lambda x: x["contribution"],
                reverse=True
            )[:3],
            "recommendations": recommendations,
            "explanation": RiskExplainer._generate_summary_explanation(risk_score, factors, risk_level)
        }
    
    @staticmethod
    def _analyze_time_risk(hour: int, day_of_week: int) -> RiskFactor:
        """Analyze time-based risk"""
        # Normal business hours: 9 AM - 6 PM, Monday-Friday
        is_business_hours = 9 <= hour <= 18
        is_weekday = day_of_week < 5
        
        if hour in [0, 1, 2, 3, 4]:
            return RiskFactor(
                name="Unusual Login Time",
                value=hour,
                weight=25.0,
                contribution=25.0,
                description=f"Login attempted at {hour}:00 (early morning hours). Legitimate users typically login during business hours (9 AM - 6 PM).",
                severity="high"
            )
        elif hour in [22, 23]:
            return RiskFactor(
                name="Late Night Login",
                value=hour,
                weight=15.0,
                contribution=15.0,
                description=f"Login attempted at {hour}:00 (late night). While not uncommon, this increases risk slightly.",
                severity="medium"
            )
        elif not is_business_hours and not is_weekday:
            return RiskFactor(
                name="Weekend Login",
                value=day_of_week,
                weight=5.0,
                contribution=5.0,
                description=f"Login on weekend (day {day_of_week}). Normal for some users but slightly increases risk.",
                severity="low"
            )
        else:
            return RiskFactor(
                name="Normal Business Hours",
                value=hour,
                weight=0.0,
                contribution=0.0,
                description=f"Login during normal business hours ({hour}:00). This is expected behavior.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_password_risk(password_strength: int) -> RiskFactor:
        """Analyze password strength risk"""
        if password_strength < 30:
            return RiskFactor(
                name="Very Weak Password",
                value=password_strength,
                weight=40.0,
                contribution=40.0,
                description=f"Password strength score is {password_strength}/100. This password is easily guessable and poses significant security risk. Use 12+ characters with uppercase, lowercase, numbers, and symbols.",
                severity="critical"
            )
        elif password_strength < 50:
            return RiskFactor(
                name="Weak Password",
                value=password_strength,
                weight=25.0,
                contribution=25.0,
                description=f"Password strength score is {password_strength}/100. Password meets minimum requirements but could be stronger. Consider adding more complexity.",
                severity="high"
            )
        elif password_strength < 70:
            return RiskFactor(
                name="Moderate Password",
                value=password_strength,
                weight=10.0,
                contribution=10.0,
                description=f"Password strength score is {password_strength}/100. Password is acceptable but could be improved.",
                severity="medium"
            )
        else:
            return RiskFactor(
                name="Strong Password",
                value=password_strength,
                weight=0.0,
                contribution=0.0,
                description=f"Password strength score is {password_strength}/100. Strong password with good complexity.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_failure_risk(failures: int) -> RiskFactor:
        """Analyze login failure risk"""
        if failures >= 5:
            return RiskFactor(
                name="Multiple Failed Attempts",
                value=failures,
                weight=50.0,
                contribution=50.0,
                description=f"{failures} consecutive failed login attempts detected. This strongly indicates brute force attack or compromised credentials.",
                severity="critical"
            )
        elif failures >= 3:
            return RiskFactor(
                name="Repeated Failures",
                value=failures,
                weight=35.0,
                contribution=35.0,
                description=f"{failures} failed login attempts. User may be having trouble remembering password, or this could be an attack attempt.",
                severity="high"
            )
        elif failures >= 1:
            return RiskFactor(
                name="Single Failure",
                value=failures,
                weight=10.0,
                contribution=10.0,
                description=f"{failures} failed login attempt. Common typo or forgotten password.",
                severity="low"
            )
        else:
            return RiskFactor(
                name="No Recent Failures",
                value=0,
                weight=0.0,
                contribution=0.0,
                description="No recent failed login attempts. This is normal behavior.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_ip_risk(ip_octet: int) -> RiskFactor:
        """Analyze IP address risk"""
        trusted_ranges = [127, 10, 172, 192]
        
        if ip_octet in trusted_ranges:
            return RiskFactor(
                name="Trusted IP Range",
                value=ip_octet,
                weight=0.0,
                contribution=0.0,
                description=f"IP address from trusted range ({ip_octet}.x.x.x). This is typically a local or private network.",
                severity="low"
            )
        elif ip_octet in [1, 2, 3, 4, 5]:
            return RiskFactor(
                name="Unusual IP Range",
                value=ip_octet,
                weight=20.0,
                contribution=20.0,
                description=f"IP address from unusual range ({ip_octet}.x.x.x). Could indicate VPN, proxy, or suspicious origin.",
                severity="medium"
            )
        else:
            return RiskFactor(
                name="External IP Range",
                value=ip_octet,
                weight=15.0,
                contribution=15.0,
                description=f"IP address from external range ({ip_octet}.x.x.x). Normal for public internet access but slightly increases risk.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_account_age_risk(age_days: int, event_type: str) -> RiskFactor:
        """Analyze account age risk"""
        if event_type == "signup":
            return RiskFactor(
                name="New Account",
                value=0,
                weight=5.0,
                contribution=5.0,
                description="New account registration. New accounts require verification before use.",
                severity="low"
            )
        
        if age_days == 0:
            return RiskFactor(
                name="Brand New Account",
                value=0,
                weight=15.0,
                contribution=15.0,
                description="Account created today. First-time login requires extra verification.",
                severity="medium"
            )
        elif age_days < 7:
            return RiskFactor(
                name="Very New Account",
                value=age_days,
                weight=10.0,
                contribution=10.0,
                description=f"Account is {age_days} days old. Still in early usage period.",
                severity="low"
            )
        elif age_days > 365:
            return RiskFactor(
                name="Established Account",
                value=age_days,
                weight=-5.0,
                contribution=-5.0,
                description=f"Account is {age_days} days old. Well-established account with usage history.",
                severity="low"
            )
        else:
            return RiskFactor(
                name="Normal Account Age",
                value=age_days,
                weight=0.0,
                contribution=0.0,
                description=f"Account is {age_days} days old. Normal account age.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_ua_risk(ua_length: int, is_mobile: int) -> RiskFactor:
        """Analyze user agent risk"""
        if ua_length > 200:
            return RiskFactor(
                name="Unusual User Agent",
                value=ua_length,
                weight=10.0,
                contribution=10.0,
                description=f"User agent string is unusually long ({ua_length} chars). Could indicate automated tool or bot.",
                severity="medium"
            )
        elif ua_length < 20:
            return RiskFactor(
                name="Suspicious User Agent",
                value=ua_length,
                weight=15.0,
                contribution=15.0,
                description=f"User agent string is unusually short ({ua_length} chars). May indicate scripted access.",
                severity="high"
            )
        elif is_mobile:
            return RiskFactor(
                name="Mobile Device",
                value=1,
                weight=5.0,
                contribution=5.0,
                description="Login from mobile device. Normal but slightly increases risk due to device portability.",
                severity="low"
            )
        else:
            return RiskFactor(
                name="Normal User Agent",
                value=ua_length,
                weight=0.0,
                contribution=0.0,
                description=f"Standard user agent ({ua_length} chars). Normal browser/client.",
                severity="low"
            )
    
    @staticmethod
    def _analyze_mfa_risk(mfa_enabled: int) -> RiskFactor:
        """Analyze MFA status risk"""
        if mfa_enabled:
            return RiskFactor(
                name="MFA Enabled",
                value=1,
                weight=-20.0,
                contribution=-20.0,
                description="Multi-factor authentication is enabled. This significantly reduces risk.",
                severity="low"
            )
        else:
            return RiskFactor(
                name="MFA Not Enabled",
                value=0,
                weight=10.0,
                contribution=10.0,
                description="Multi-factor authentication is not enabled. Enabling MFA would improve security.",
                severity="medium"
            )
    
    @staticmethod
    def _determine_risk_level(score: float) -> str:
        """Determine overall risk level"""
        if score >= 80:
            return "critical"
        elif score >= 60:
            return "high"
        elif score >= 40:
            return "medium"
        elif score >= 20:
            return "low"
        else:
            return "minimal"
    
    @staticmethod
    def _generate_recommendations(factors: List[RiskFactor], risk_score: float) -> List[str]:
        """Generate security recommendations"""
        recommendations = []
        
        if risk_score >= 80:
            recommendations.append("CRITICAL: Immediate manual review required. Consider blocking this request.")
        elif risk_score >= 60:
            recommendations.append("HIGH RISK: Require additional verification (MFA) before allowing access.")
        elif risk_score >= 40:
            recommendations.append("MEDIUM RISK: Monitor this session closely. Consider requiring MFA.")
        
        # Factor-specific recommendations
        for factor in factors:
            if factor.severity == "critical":
                if "password" in factor.name.lower():
                    recommendations.append("Require password change to a stronger password.")
                elif "failure" in factor.name.lower():
                    recommendations.append("Consider temporary account lockout due to repeated failures.")
            elif factor.severity == "high":
                if "time" in factor.name.lower():
                    recommendations.append("Verify user identity through additional channel.")
                elif "ip" in factor.name.lower():
                    recommendations.append("Check if IP address matches user's usual location.")
        
        if not recommendations:
            recommendations.append("Low risk detected. Standard authentication procedures apply.")
        
        return recommendations
    
    @staticmethod
    def _generate_summary_explanation(score: float, factors: List[RiskFactor], level: str) -> str:
        """Generate human-readable summary"""
        top_factors = sorted(factors, key=lambda x: abs(x.contribution), reverse=True)[:3]
        
        explanation = f"Risk Score: {score:.1f}/100 ({level.upper()} RISK)\n\n"
        explanation += "This score is calculated based on multiple security factors:\n\n"
        
        for i, factor in enumerate(top_factors, 1):
            sign = "+" if factor.contribution > 0 else ""
            explanation += f"{i}. {factor.name}: {sign}{factor.contribution:.1f} points\n"
            explanation += f"   {factor.description}\n\n"
        
        explanation += f"\nOverall Assessment: "
        if level == "critical":
            explanation += "This request shows multiple critical security concerns and should be blocked or require manual review."
        elif level == "high":
            explanation += "This request has elevated risk factors and requires additional verification."
        elif level == "medium":
            explanation += "This request has some risk factors but may be legitimate with proper verification."
        else:
            explanation += "This request appears to be low risk and can proceed with standard authentication."
        
        return explanation
