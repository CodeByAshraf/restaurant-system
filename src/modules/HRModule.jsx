import { useState, useMemo, useEffect } from 'react';
import { fmtC, genId, safeId } from '../utils/helpers';
import { withErrorBoundary } from '../components/ErrorBoundary';
import { JOB_TITLES } from '../data/initialData';
import PrintPdfBtn from '../components/PrintPdfBtn';
import SlidePanel from '../components/SlidePanel';
import QuickAddModal, { QuickAddBtn } from '../components/QuickAddModal';

function F({ label, required, error, span, children }) {
  return (
    <div className="sp-form-group" style={span ? { gridColumn: `span ${span}` } : {}}>
      <label className="sp-label">{label}{required && <span className="req"> *</span>}</label>
      {children}
      {error && <div className="sp-err">⚠ {error}</div>}
    </div>
  );
}

const ARABIC_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];

// ── سجل المرتبات ──────────────────────────────────────────────
function PayrollSearch({ payroll, employees }) {
  const [searchYear,  setSearchYear]  = useState(new Date().getFullYear());
  const [searchMonth, setSearchMonth] = useState("");

  const filtered = payroll.filter(p => {
    const [yr, mo] = (p.month || "").split("-");
    return String(searchYear) === yr && (!searchMonth || mo === searchMonth);
  });
  const sorted = [...filtered].sort((a,b) => b.month.localeCompare(a.month));

  return (
    <>
      <div style={{ display:"flex", gap:10, marginBottom:14, flexDirection:"row-reverse", alignItems:"center", flexWrap:"wrap" }}>
        <select className="form-select" style={{ flex:"0 0 100px" }} value={searchYear}
          onChange={e => setSearchYear(+e.target.value)}>
          {[2023,2024,2025,2026].map(y => <option key={y}>{y}</option>)}
        </select>
        <select className="form-select" style={{ flex:"0 0 150px" }} value={searchMonth}
          onChange={e => setSearchMonth(e.target.value)}>
          <option value="">كل الشهور</option>
          {ARABIC_MONTHS.map((name,i) => (
            <option key={i} value={String(i+1).padStart(2,"0")}>{name}</option>
          ))}
        </select>
        {searchMonth && <button className="btn btn-ghost btn-sm" onClick={() => setSearchMonth("")}>✕ مسح</button>}
        <span style={{ fontSize:11, color:"var(--text3)" }}>{filtered.length} سجل</span>
      </div>
      <div className="table-wrap">
        <table style={{minWidth:1020}}>
          <thead><tr>
            <th>الموظف</th><th>الشهر</th><th>الراتب الأساسي</th>
            <th>الحوافز</th><th>الخصومات</th>
            <th>خصم سلفة</th><th>خصم مؤجل</th>
            <th>الصافي</th><th>تاريخ الصرف</th><th>الحالة</th>
          </tr></thead>
          <tbody>
            {sorted.length === 0 && (
              <tr><td colSpan={10}>
                <div className="empty-state">
                  <div className="empty-state-icon">💰</div>
                  <div className="empty-state-title">لا توجد نتائج</div>
                </div>
              </td></tr>
            )}
            {sorted.map(p => {
              const emp = employees.find(e => e.id === p.empId);
              return (
                <tr key={p.id}>
                  <td className="td-main">{emp?.name || p.empId}</td>
                  <td className="td-mono">
                    <span style={{ fontWeight:700, color:"var(--blue)" }}>
                      {p.salaryMonthName || p.month}
                    </span>
                  </td>
                  <td className="td-mono">{fmtC(p.baseSalary)}</td>
                  <td className="td-mono" style={{ color:"var(--green)" }}>{p.bonus>0?`+${fmtC(p.bonus)}`:"—"}</td>
                  <td className="td-mono" style={{ color:"var(--red)" }}>{p.deductions>0?`-${fmtC(p.deductions)}`:"—"}</td>
                  <td className="td-mono" style={{ color:"var(--orange)" }}>{p.loanDeduct>0?`-${fmtC(p.loanDeduct)}`:"—"}</td>
                  <td className="td-mono" style={{ color:"var(--purple)" }}>{p.deferredDeduct>0?`-${fmtC(p.deferredDeduct)}`:"—"}</td>
                  <td className="td-mono" style={{ color:"var(--accent)", fontWeight:800 }}>{fmtC(p.net)}</td>
                  <td className="td-mono" style={{ fontSize:11 }}>{p.paidDate}</td>
                  <td><span className="badge badge-over">✓ مصروف</span></td>
                </tr>
              );
            })}
            {sorted.length > 0 && (
              <tr className="totals-row">
                <td colSpan={7} className="td-main">الإجمالي ({filtered.length})</td>
                <td className="td-mono" style={{ color:"var(--accent)" }}>
                  {fmtC(filtered.reduce((s,p) => s+p.net, 0))}
                </td>
                <td colSpan={2}></td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ══════════════════════════════════════════════════════════════
function HRModule({ employees, setEmployees, loans, setLoans, payroll, setPayroll, branches, setBranches, onPrint, addLog, currentUser }) {
  const [activeTab,     setActiveTab]     = useState("employees");
  const [searchEmp,     setSearchEmp]     = useState("");
  const [loanTypeFilter,setLoanTypeFilter]= useState("all");

  // panels
  const [empPanel,       setEmpPanel]       = useState(false);
  const [loanPanel,      setLoanPanel]      = useState(false);
  const [deferredPanel,  setDeferredPanel]  = useState(false);
  const [payPanel,       setPayPanel]       = useState(false);
  const [editEmpId,      setEditEmpId]      = useState(null);
  const [quickAddBranch, setQuickAddBranch] = useState(false);

  const ARABIC_MONTHS_LOCAL = ARABIC_MONTHS;
  const currentYear     = new Date().getFullYear();
  const currentMonthIdx = new Date().getMonth();

  // ── نماذج ─────────────────────────────────────────────────────
  const emptyEmp = (list) => ({
    id: genId(list, "EMP"), name: "", job: JOB_TITLES[0],
    branchId: "", phone: "", salary: "", hireDate: "", status: "نشط"
  });

  // سلفة عادية
  const emptyLoan = () => ({
    empId: "", amount: "", date: new Date().toISOString().split("T")[0],
    reason: "", paid: 0, type: "regular"
  });

  // سلفة مؤجلة
  const emptyDeferred = () => ({
    empId: "", totalAmount: "", monthlyInstallment: "",
    date: new Date().toISOString().split("T")[0],
    reason: "", paidSoFar: 0
  });

  const emptyPay = () => ({
    empId: "", salaryYear: currentYear, salaryMonthIdx: currentMonthIdx,
    bonus: 0, deductions: 0,
    loanDeduct:     "",   // يتعبى تلقائياً
    deferredDeduct: "",   // يتعبى تلقائياً
  });

  const [empForm,      setEmpForm]      = useState(() => emptyEmp([]));
  const [loanForm,     setLoanForm]     = useState(emptyLoan);
  const [deferredForm, setDeferredForm] = useState(emptyDeferred);
  const [payForm,      setPayForm]      = useState(emptyPay);
  const [empErrors,    setEmpErrors]    = useState({});

  // ── open handlers ─────────────────────────────────────────────
  const openAddEmp  = () => { setEmpForm(emptyEmp(employees)); setEditEmpId(null); setEmpErrors({}); setEmpPanel(true); };
  const openEditEmp = (emp) => { setEmpForm({...emp, salary:String(emp.salary)}); setEditEmpId(emp.id); setEmpErrors({}); setEmpPanel(true); };
  const openAddLoan = (prefillEmp="") => { setLoanForm({...emptyLoan(), empId:prefillEmp}); setLoanPanel(true); };
  const openAddDeferred = (prefillEmp="") => { setDeferredForm({...emptyDeferred(), empId:prefillEmp}); setDeferredPanel(true); };
  const openAddPay  = (prefillEmp="") => { setPayForm({...emptyPay(), empId:prefillEmp}); setPayPanel(true); };

  // ── حسابات السلف ─────────────────────────────────────────────
  // سلف عادية قائمة للموظف
  const getRegularPending = (empId) =>
    loans.filter(l => l.empId===empId && l.type!=="deferred" && l.status!=="مسدد")
      .reduce((s,l) => s+(l.amount-l.paid), 0);

  // سلف مؤجلة: الرصيد المتبقي
  const getDeferredBalance = (empId) =>
    loans.filter(l => l.empId===empId && l.type==="deferred" && l.status!=="مسدد")
      .reduce((s,l) => s+((l.totalAmount||l.amount)-(l.paidSoFar||l.paid)), 0);

  // سلف مؤجلة: القسط الشهري الإجمالي
  const getDeferredMonthly = (empId) =>
    loans.filter(l => l.empId===empId && l.type==="deferred" && l.status!=="مسدد")
      .reduce((s,l) => s+(+l.monthlyInstallment||0), 0);

  const filteredEmps = useMemo(() =>
    employees.filter(e =>
      !searchEmp || e.name.includes(searchEmp) || e.id.includes(searchEmp) ||
      e.job.includes(searchEmp) || (branches.find(b=>b.id===e.branchId)?.name||"").includes(searchEmp)
    ), [employees, searchEmp, branches]);

  // الشهر بصيغة YYYY-MM
  const selectedMonthStr = useMemo(() => {
    const mo = String(payForm.salaryMonthIdx+1).padStart(2,"0");
    return `${payForm.salaryYear}-${mo}`;
  }, [payForm.salaryYear, payForm.salaryMonthIdx]);

  // ── Auto-fill: السلف العادية في الشهر المحدد ─────────────────
  const autoLoanDeduct = useMemo(() => {
    if (!payForm.empId || !selectedMonthStr) return 0;
    const [yr, mo] = selectedMonthStr.split("-");
    const firstDay = `${yr}-${mo}-01`;
    const lastDay  = `${yr}-${mo}-${new Date(+yr,+mo,0).getDate().toString().padStart(2,"0")}`;
    return loans
      .filter(l => l.empId===payForm.empId && l.type!=="deferred" &&
        l.date>=firstDay && l.date<=lastDay && l.status!=="مسدد")
      .reduce((s,l) => s+(l.amount-l.paid), 0);
  }, [payForm.empId, selectedMonthStr, loans]);

  // ── Auto-fill: القسط الشهري للسلف المؤجلة ────────────────────
  const autoDeferred = useMemo(() => {
    if (!payForm.empId) return 0;
    return getDeferredMonthly(payForm.empId);
  }, [payForm.empId, loans]);

  // رصيد السلف المؤجلة الكلي للموظف
  const deferredBalance = useMemo(() => {
    if (!payForm.empId) return 0;
    return getDeferredBalance(payForm.empId);
  }, [payForm.empId, loans]);

  // ── تعبئة تلقائية لما يتغير الموظف أو الشهر ─────────────────
  useEffect(() => {
    if (!payPanel) return;
    setPayForm(f => ({
      ...f,
      loanDeduct:     autoLoanDeduct > 0 ? String(autoLoanDeduct) : "",
      deferredDeduct: autoDeferred   > 0 ? String(Math.min(autoDeferred, deferredBalance)) : "",
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payForm.empId, payForm.salaryMonthIdx, payForm.salaryYear, payPanel]);

  // صافي المرتب preview
  const netPreview = useMemo(() => {
    if (!payForm.empId) return 0;
    const emp = employees.find(e => e.id===payForm.empId);
    if (!emp) return 0;
    const ld = +payForm.loanDeduct     || 0;
    const dd = +payForm.deferredDeduct || 0;
    return emp.salary + (+payForm.bonus||0) - (+payForm.deductions||0) - ld - dd;
  }, [payForm, employees]);

  // ── validation ────────────────────────────────────────────────
  const validateEmp = () => {
    const e = {};
    if (!empForm.name.trim())              e.name     = "الاسم مطلوب";
    if (!empForm.branchId)                 e.branchId = "اختر الفرع";
    if (!empForm.salary||+empForm.salary<=0) e.salary = "أدخل الراتب";
    setEmpErrors(e); return !Object.keys(e).length;
  };

  // ── save handlers ─────────────────────────────────────────────
  const handleSaveEmp = () => {
    if (!validateEmp()) return;
    const record = {...empForm, salary:+empForm.salary};
    if (editEmpId) {
      setEmployees(employees.map(em => em.id===editEmpId ? record : em));
      addLog?.({userName:currentUser, action:'update', module:'hr', recordId:editEmpId, description:`تعديل موظف: ${record.name}`});
    } else {
      setEmployees(prev => [...prev, record]);
      addLog?.({userName:currentUser, action:'create', module:'hr', recordId:record.id, description:`إضافة موظف: ${record.name}`});
    }
    setEmpPanel(false); setEditEmpId(null);
  };

  const handleSaveLoan = () => {
    if (!loanForm.empId || !loanForm.amount) return;
    setLoans(prev => [...prev, {
      ...loanForm, id:safeId(loans,"LN"),
      amount:+loanForm.amount, paid:0, status:"قائم", type:"regular"
    }]);
    setLoanPanel(false);
  };

  const handleSaveDeferred = () => {
    if (!deferredForm.empId || !deferredForm.totalAmount || !deferredForm.monthlyInstallment) return;
    setLoans(prev => [...prev, {
      id:                  safeId(loans,"LN"),
      empId:               deferredForm.empId,
      type:                "deferred",
      amount:              +deferredForm.totalAmount,
      totalAmount:         +deferredForm.totalAmount,
      monthlyInstallment:  +deferredForm.monthlyInstallment,
      paidSoFar:           0,
      paid:                0,
      date:                deferredForm.date,
      reason:              deferredForm.reason,
      status:              "قائم",
    }]);
    setDeferredPanel(false);
  };

  const handlePayLoan = (loanId, payAmount) => {
    setLoans(loans.map(l => {
      if (l.id !== loanId) return l;
      const newPaid = Math.min(l.paid + +payAmount, l.amount);
      return {...l, paid:newPaid, status:newPaid>=l.amount?"مسدد":"جزئي"};
    }));
  };

  const handleClosePayroll = () => {
    if (!payForm.empId || !selectedMonthStr) return;
    const emp = employees.find(e => e.id===payForm.empId);
    if (!emp) return;
    if (payroll.find(p => p.empId===payForm.empId && p.month===selectedMonthStr))
      return alert("تم صرف مرتب هذا الشهر لهذا الموظف مسبقاً");

    const ld = +payForm.loanDeduct     || 0;
    const dd = +payForm.deferredDeduct || 0;

    // ── خصم تلقائي من رصيد السلف المؤجلة ────────────────────
    if (dd > 0) {
      let remaining = dd;
      setLoans(prev => prev.map(l => {
        if (l.empId!==payForm.empId || l.type!=="deferred" || l.status==="مسدد" || remaining<=0) return l;
        const canDeduct    = Math.min((l.totalAmount||l.amount)-(l.paidSoFar||0), remaining);
        remaining         -= canDeduct;
        const newPaidSoFar = (l.paidSoFar||0) + canDeduct;
        const newPaid      = (l.paid||0)      + canDeduct;
        const total        = l.totalAmount || l.amount;
        return {
          ...l,
          paidSoFar: newPaidSoFar,
          paid:      newPaid,
          status:    newPaidSoFar >= total ? "مسدد" : "جزئي",
        };
      }));
    }

    setPayroll(prev => [...prev, {
      id:              safeId(payroll,"PR"),
      empId:           payForm.empId,
      month:           selectedMonthStr,
      salaryMonthName: ARABIC_MONTHS_LOCAL[payForm.salaryMonthIdx],
      baseSalary:      emp.salary,
      bonus:           +payForm.bonus||0,
      deductions:      +payForm.deductions||0,
      loanDeduct:      ld,
      deferredDeduct:  dd,
      net:             netPreview,
      paid:            true,
      paidDate:        new Date().toISOString().split("T")[0],
    }]);
    addLog?.({userName:currentUser, action:'finance', module:'payroll', recordId:'',
      description:`صرف راتب: ${emp.name} — ${ARABIC_MONTHS_LOCAL[payForm.salaryMonthIdx]} ${payForm.salaryYear}`});
    setPayPanel(false);
  };

  // قوائم السلف المفلترة
  const displayLoans = useMemo(() => {
    if (loanTypeFilter==="regular")  return loans.filter(l => l.type!=="deferred");
    if (loanTypeFilter==="deferred") return loans.filter(l => l.type==="deferred");
    return loans;
  }, [loans, loanTypeFilter]);

  // ══════════════════════════════════════════════════════════════
  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">إدارة الموارد البشرية</div>
          <div className="page-sub">// الموظفون — السلف — السلف المؤجلة — المرتبات</div>
        </div>
        <PrintPdfBtn title="تقرير الموارد البشرية" reportType="hr"
          calc={{reportRows:[],recipeCosts:{}}} items={[]} recipes={[]} purchases={[]} sales={[]}
          waste={[]} transfers={[]} balances={{}} branches={branches} suppliers={[]} branchFilter="ALL"
          employees={filteredEmps} loans={loans} payroll={payroll} />
      </div>

      {/* KPI */}
      <div className="kpi-grid" style={{ gridTemplateColumns:"repeat(4,1fr)" }}>
        <div className="kpi-card blue">
          <div className="kpi-label">👥 الموظفين النشطين</div>
          <div className="kpi-value">{employees.filter(e=>e.status==="نشط").length}</div>
          <div className="kpi-sub">موظف نشط</div>
        </div>
        <div className="kpi-card accent">
          <div className="kpi-label">💼 إجمالي الرواتب</div>
          <div className="kpi-value" style={{fontSize:18}}>{fmtC(employees.reduce((s,e)=>s+e.salary,0))}</div>
          <div className="kpi-sub">شهرياً</div>
        </div>
        <div className="kpi-card red">
          <div className="kpi-label">💳 سلف عادية قائمة</div>
          <div className="kpi-value" style={{fontSize:18}}>
            {fmtC(loans.filter(l=>l.status!=="مسدد"&&l.type!=="deferred").reduce((s,l)=>s+(l.amount-l.paid),0))}
          </div>
          <div className="kpi-sub">غير مسددة</div>
        </div>
        <div className="kpi-card" style={{borderTop:"3px solid var(--purple)"}}>
          <div className="kpi-label">🔄 سلف مؤجلة متبقية</div>
          <div className="kpi-value" style={{fontSize:18,color:"var(--purple)"}}>
            {fmtC(loans.filter(l=>l.type==="deferred"&&l.status!=="مسدد").reduce((s,l)=>s+((l.totalAmount||l.amount)-(l.paidSoFar||l.paid)),0))}
          </div>
          <div className="kpi-sub">على دفعات</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {[["employees","👥 الموظفين"],["loans","💳 السلف"],["payroll","💰 المرتبات"]].map(([id,label]) => (
          <div key={id} className={`tab${activeTab===id?" active":""}`} onClick={() => setActiveTab(id)}>{label}</div>
        ))}
      </div>

      {/* ══ تبويب الموظفين ══ */}
      {activeTab === "employees" && (
        <div className="card">
          <div className="list-toolbar">
            <div className="list-toolbar-right">
              <div className="list-search">
                <span className="list-search-icon">🔍</span>
                <input className="form-input" placeholder="بحث بالاسم أو الكود أو الوظيفة..." value={searchEmp}
                  onChange={e => setSearchEmp(e.target.value)} />
              </div>
              {searchEmp && <button className="btn btn-ghost btn-sm" onClick={() => setSearchEmp("")}>✕</button>}
            </div>
            <div className="list-toolbar-left">
              <button className="btn-add" onClick={openAddEmp}>+ إضافة موظف</button>
            </div>
          </div>
          <div className="table-wrap">
            <table style={{minWidth:1080}}>
              <colgroup>
                <col style={{width:90}}/><col style={{width:140}}/><col style={{width:110}}/>
                <col style={{width:140}}/><col style={{width:120}}/><col style={{width:110}}/>
                <col style={{width:110}}/><col style={{width:110}}/><col style={{width:80}}/>
                <col style={{width:120}}/>
              </colgroup>
              <thead><tr>
                <th>الكود</th><th>الاسم</th><th>الوظيفة</th><th>الفرع</th>
                <th>الهاتف</th><th>الراتب</th>
                <th>سلف عادية</th><th>سلف مؤجلة</th>
                <th>الحالة</th><th></th>
              </tr></thead>
              <tbody>
                {filteredEmps.length===0 && (
                  <tr><td colSpan={10}>
                    <div className="empty-state">
                      <div className="empty-state-icon">👥</div>
                      <div className="empty-state-title">{searchEmp?"لا نتائج":"لا يوجد موظفون"}</div>
                    </div>
                  </td></tr>
                )}
                {filteredEmps.map(emp => {
                  const br = branches.find(b => b.id===emp.branchId);
                  const pl = getRegularPending(emp.id);
                  const dl = getDeferredBalance(emp.id);
                  return (
                    <tr key={emp.id}>
                      <td><span className="td-code">{emp.id}</span></td>
                      <td className="td-main">{emp.name}</td>
                      <td style={{fontSize:12,color:"var(--text2)"}}>{emp.job}</td>
                      <td><span className="badge badge-branch">{br?.name||"—"}</span></td>
                      <td className="td-mono" style={{fontSize:11,color:"var(--blue)"}}>{emp.phone||"—"}</td>
                      <td className="td-mono" style={{color:"var(--accent)",fontWeight:700}}>{fmtC(emp.salary)}</td>
                      <td className="td-mono" style={{color:pl>0?"var(--red)":"var(--green)"}}>
                        {pl>0?fmtC(pl):"لا يوجد"}
                      </td>
                      <td className="td-mono" style={{color:dl>0?"var(--purple)":"var(--text3)"}}>
                        {dl>0?fmtC(dl):"—"}
                      </td>
                      <td><span className={`badge ${emp.status==="نشط"?"badge-over":emp.status==="إجازة"?"badge-دواجن":"badge-short"}`}>{emp.status}</span></td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm" onClick={() => openEditEmp(emp)}>تعديل</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => { openAddLoan(emp.id); setActiveTab("loans"); }}>سلفة</button>
                          <button className="btn btn-ghost btn-sm"
                            style={{color:"var(--purple)",borderColor:"var(--purple)"}}
                            onClick={() => { openAddDeferred(emp.id); setActiveTab("loans"); }}>
                            🔄 مؤجلة
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => { openAddPay(emp.id); setActiveTab("payroll"); }}>مرتب</button>
                          <button className="btn btn-danger btn-sm" onClick={() => setEmployees(employees.filter(x=>x.id!==emp.id))}>حذف</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══ تبويب السلف ══ */}
      {activeTab === "loans" && (
        <div className="card">
          <div className="list-toolbar">
            <div className="list-toolbar-right">
              {/* فلتر النوع */}
              <div style={{display:"flex",gap:4}}>
                {[["all","الكل"],["regular","💳 عادية"],["deferred","🔄 مؤجلة"]].map(([v,l])=>(
                  <button key={v} onClick={()=>setLoanTypeFilter(v)}
                    style={{padding:"5px 12px",borderRadius:7,border:"none",cursor:"pointer",
                      fontFamily:"Cairo,sans-serif",fontWeight:700,fontSize:12,
                      background:loanTypeFilter===v?"var(--accent)":"var(--surface2)",
                      color:loanTypeFilter===v?"#000":"var(--text2)"}}>
                    {l}
                  </button>
                ))}
              </div>
              <span style={{fontSize:12,color:"var(--text3)",marginRight:8}}>{displayLoans.length} سجل</span>
            </div>
            <div className="list-toolbar-left">
              <button className="btn btn-ghost btn-sm"
                style={{color:"var(--purple)",border:"1px solid var(--purple)"}}
                onClick={() => openAddDeferred()}>
                + سلفة مؤجلة
              </button>
              <button className="btn-add" onClick={() => openAddLoan()}>+ سلفة عادية</button>
            </div>
          </div>
          <div className="table-wrap">
            <table style={{minWidth:920}}>
              <thead><tr>
                <th>رقم السلفة</th><th>الموظف</th><th>النوع</th><th>التاريخ</th>
                <th>الإجمالي</th><th>المسدد</th><th>المتبقي</th>
                <th>القسط الشهري</th><th>السبب</th><th>الحالة</th><th></th>
              </tr></thead>
              <tbody>
                {displayLoans.length===0 && (
                  <tr><td colSpan={11}>
                    <div className="empty-state">
                      <div className="empty-state-icon">💳</div>
                      <div className="empty-state-title">لا توجد سلف</div>
                    </div>
                  </td></tr>
                )}
                {displayLoans.map(l => {
                  const emp       = employees.find(e => e.id===l.empId);
                  const isDefer   = l.type==="deferred";
                  const total     = isDefer ? (l.totalAmount||l.amount) : l.amount;
                  const paidSoFar = isDefer ? (l.paidSoFar||0) : l.paid;
                  const remaining = total - paidSoFar;
                  return (
                    <tr key={l.id}>
                      <td><span className="td-code">{l.id}</span></td>
                      <td className="td-main">{emp?.name||"—"}</td>
                      <td>
                        {isDefer
                          ? <span style={{color:"var(--purple)",fontWeight:700,fontSize:11}}>🔄 مؤجلة</span>
                          : <span style={{color:"var(--orange)",fontWeight:700,fontSize:11}}>💳 عادية</span>}
                      </td>
                      <td className="td-mono">{l.date}</td>
                      <td className="td-mono">{fmtC(total)}</td>
                      <td className="td-mono" style={{color:"var(--green)"}}>{fmtC(paidSoFar)}</td>
                      <td className="td-mono" style={{color:remaining>0?"var(--red)":"var(--green)",fontWeight:700}}>
                        {remaining>0?fmtC(remaining):"✓ مسدد"}
                      </td>
                      <td className="td-mono" style={{color:"var(--purple)"}}>
                        {isDefer ? fmtC(l.monthlyInstallment||0) : "—"}
                      </td>
                      <td style={{fontSize:12}}>{l.reason||"—"}</td>
                      <td><span className={`badge ${l.status==="مسدد"?"badge-over":"badge-short"}`}>{l.status||"قائم"}</span></td>
                      <td>
                        <div className="row-actions">
                          {remaining>0 && !isDefer && (
                            <button className="btn btn-ghost btn-sm" onClick={() => {
                              const amount = prompt("أدخل مبلغ السداد:", remaining);
                              if (amount) handlePayLoan(l.id, amount);
                            }}>💰 سداد</button>
                          )}
                          <button className="btn btn-danger btn-sm" onClick={() => setLoans(loans.filter(x=>x.id!==l.id))}>حذف</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══ تبويب المرتبات ══ */}
      {activeTab === "payroll" && (
        <div className="card">
          <div className="list-toolbar">
            <div className="list-toolbar-right">
              <span style={{fontSize:13,color:"var(--text2)",fontWeight:700}}>{payroll.length} سجل مرتب</span>
            </div>
            <div className="list-toolbar-left">
              <button className="btn-add" onClick={() => openAddPay()}>+ إغلاق مرتب</button>
            </div>
          </div>
          <div className="card-title" style={{marginTop:0,marginBottom:14}}>سجل المرتبات المصروفة</div>
          <PayrollSearch payroll={payroll} employees={employees} />
        </div>
      )}

      {/* ══ SlidePanel: موظف ══ */}
      <SlidePanel open={empPanel} onClose={() => { setEmpPanel(false); setEditEmpId(null); }}
        title={editEmpId?"تعديل موظف":"إضافة موظف جديد"} subtitle="إدارة الموارد البشرية" icon="👤">
        <div className="sp-section-title">البيانات الأساسية</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <F label="كود الموظف">
            <input className="form-input" value={empForm.id} readOnly
              style={{background:"var(--surface3)",color:"var(--accent)",fontFamily:"IBM Plex Mono",fontWeight:700,cursor:"default"}} />
          </F>
          <F label="الاسم الكامل" required error={empErrors.name}>
            <input className={`form-input${empErrors.name?" error":""}`} value={empForm.name}
              onChange={e=>{setEmpForm(f=>({...f,name:e.target.value}));setEmpErrors(v=>({...v,name:""}));}}
              placeholder="الاسم الرباعي" autoFocus />
          </F>
          <F label="الوظيفة">
            <select className="form-select" value={empForm.job} onChange={e=>setEmpForm(f=>({...f,job:e.target.value}))}>
              {JOB_TITLES.map(j=><option key={j}>{j}</option>)}
            </select>
          </F>
          <F label="الفرع" required error={empErrors.branchId}>
            <div style={{ display:'flex', gap:6, alignItems:'center' }}>
              <select className={`form-select${empErrors.branchId?" error":""}`} style={{ flex:1 }} value={empForm.branchId}
                onChange={e=>{setEmpForm(f=>({...f,branchId:e.target.value}));setEmpErrors(v=>({...v,branchId:""}));}}>
                <option value="">-- اختر الفرع --</option>
                {branches.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <QuickAddBtn onClick={() => setQuickAddBranch(true)} label="فرع" />
            </div>
          </F>
          <F label="رقم الهاتف">
            <input className="form-input" value={empForm.phone} onChange={e=>setEmpForm(f=>({...f,phone:e.target.value}))} placeholder="01X..." />
          </F>
          <F label="الراتب الأساسي (ج.م)" required error={empErrors.salary}>
            <input className={`form-input${empErrors.salary?" error":""}`} type="number" min="0"
              value={empForm.salary} placeholder="0.00"
              onChange={e=>{setEmpForm(f=>({...f,salary:e.target.value}));setEmpErrors(v=>({...v,salary:""}));}} />
          </F>
          <F label="تاريخ التعيين">
            <input className="form-input" type="date" value={empForm.hireDate} onChange={e=>setEmpForm(f=>({...f,hireDate:e.target.value}))} />
          </F>
          <F label="الحالة">
            <select className="form-select" value={empForm.status} onChange={e=>setEmpForm(f=>({...f,status:e.target.value}))}>
              <option>نشط</option><option>إجازة</option><option>منتهي الخدمة</option>
            </select>
          </F>
        </div>
        <div className="sp-actions">
          <button className="btn btn-primary" style={{flex:1}} onClick={handleSaveEmp}>{editEmpId?"💾 تحديث":"+ إضافة موظف"}</button>
          <button className="btn btn-ghost" onClick={()=>{setEmpPanel(false);setEditEmpId(null);}}>إلغاء</button>
        </div>
      </SlidePanel>

      {/* ══ SlidePanel: سلفة عادية ══ */}
      <SlidePanel open={loanPanel} onClose={() => setLoanPanel(false)}
        title="تسجيل سلفة عادية" subtitle="تُسدَّد دفعة أو أقساط يدوية" icon="💳">
        <div className="sp-section-title">بيانات السلفة</div>
        <F label="الموظف" required>
          <select className="form-select" value={loanForm.empId} onChange={e=>setLoanForm(f=>({...f,empId:e.target.value}))}>
            <option value="">-- اختر الموظف --</option>
            {employees.filter(e=>e.status==="نشط").map(e=><option key={e.id} value={e.id}>{e.name} — {e.job}</option>)}
          </select>
        </F>
        {loanForm.empId && (
          <div style={{padding:"9px 14px",background:"rgba(240,82,82,0.07)",border:"1px solid rgba(240,82,82,0.2)",borderRadius:8,marginBottom:14,fontSize:12}}>
            💳 السلف القائمة: <strong style={{color:"var(--red)"}}>{fmtC(getRegularPending(loanForm.empId))}</strong>
          </div>
        )}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <F label="مبلغ السلفة (ج.م)" required>
            <input className="form-input" type="number" min="0" value={loanForm.amount}
              onChange={e=>setLoanForm(f=>({...f,amount:e.target.value}))} placeholder="0.00" />
          </F>
          <F label="التاريخ">
            <input className="form-input" type="date" value={loanForm.date} onChange={e=>setLoanForm(f=>({...f,date:e.target.value}))} />
          </F>
          <F label="السبب" span={2}>
            <input className="form-input" value={loanForm.reason} onChange={e=>setLoanForm(f=>({...f,reason:e.target.value}))} placeholder="مثال: ظروف خاصة" />
          </F>
        </div>
        <div className="sp-actions">
          <button className="btn btn-primary" style={{flex:1}} onClick={handleSaveLoan}>+ تسجيل السلفة</button>
          <button className="btn btn-ghost" onClick={()=>setLoanPanel(false)}>إلغاء</button>
        </div>
      </SlidePanel>

      {/* ══ SlidePanel: سلفة مؤجلة ══ */}
      <SlidePanel open={deferredPanel} onClose={() => setDeferredPanel(false)}
        title="تسجيل سلفة مؤجلة" subtitle="تُخصم تلقائياً من المرتب شهرياً" icon="🔄">
        <div style={{padding:"9px 14px",background:"rgba(167,139,250,0.07)",border:"1px solid rgba(167,139,250,0.2)",borderRadius:8,marginBottom:14,fontSize:12,color:"var(--purple)"}}>
          🔄 السلفة المؤجلة تُخصم تلقائياً بقسط شهري ثابت حتى السداد الكامل
        </div>
        <div className="sp-section-title">بيانات السلفة المؤجلة</div>
        <F label="الموظف" required>
          <select className="form-select" value={deferredForm.empId} onChange={e=>setDeferredForm(f=>({...f,empId:e.target.value}))}>
            <option value="">-- اختر الموظف --</option>
            {employees.filter(e=>e.status==="نشط").map(e=><option key={e.id} value={e.id}>{e.name} — {fmtC(e.salary)}</option>)}
          </select>
        </F>
        {deferredForm.empId && getDeferredBalance(deferredForm.empId) > 0 && (
          <div style={{padding:"9px 14px",background:"rgba(167,139,250,0.07)",border:"1px solid rgba(167,139,250,0.2)",borderRadius:8,marginBottom:14,fontSize:12}}>
            🔄 سلف مؤجلة قائمة: <strong style={{color:"var(--purple)"}}>{fmtC(getDeferredBalance(deferredForm.empId))}</strong>
            &nbsp;|&nbsp; قسط شهري: <strong style={{color:"var(--purple)"}}>{fmtC(getDeferredMonthly(deferredForm.empId))}</strong>
          </div>
        )}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <F label="إجمالي مبلغ السلفة (ج.م)" required>
            <input className="form-input" type="number" min="0" value={deferredForm.totalAmount}
              onChange={e=>setDeferredForm(f=>({...f,totalAmount:e.target.value}))} placeholder="مثال: 5000" />
          </F>
          <F label="القسط الشهري (ج.م)" required>
            <input className="form-input" type="number" min="0" value={deferredForm.monthlyInstallment}
              onChange={e=>setDeferredForm(f=>({...f,monthlyInstallment:e.target.value}))} placeholder="مثال: 500" />
            {deferredForm.totalAmount && deferredForm.monthlyInstallment && +deferredForm.monthlyInstallment > 0 && (
              <div style={{fontSize:10,color:"var(--purple)",marginTop:3}}>
                ≈ {Math.ceil(+deferredForm.totalAmount / +deferredForm.monthlyInstallment)} شهر للسداد
              </div>
            )}
          </F>
          <F label="تاريخ السلفة">
            <input className="form-input" type="date" value={deferredForm.date} onChange={e=>setDeferredForm(f=>({...f,date:e.target.value}))} />
          </F>
          <F label="السبب / الظرف الطارئ">
            <input className="form-input" value={deferredForm.reason} onChange={e=>setDeferredForm(f=>({...f,reason:e.target.value}))} placeholder="حادث، زفاف، علاج..." />
          </F>
        </div>
        <div className="sp-actions">
          <button className="btn btn-primary" style={{flex:1,background:"var(--purple)",border:"none"}} onClick={handleSaveDeferred}>
            🔄 تسجيل السلفة المؤجلة
          </button>
          <button className="btn btn-ghost" onClick={()=>setDeferredPanel(false)}>إلغاء</button>
        </div>
      </SlidePanel>

      {/* ══ SlidePanel: إغلاق مرتب ══ */}
      <SlidePanel open={payPanel} onClose={() => setPayPanel(false)}
        title="إغلاق مرتب موظف" subtitle="إدارة الموارد البشرية" icon="💰">
        <div className="sp-section-title">بيانات المرتب</div>

        {/* الموظف */}
        <F label="الموظف" required>
          <select className="form-select" value={payForm.empId}
            onChange={e => setPayForm(f=>({...f, empId:e.target.value}))}>
            <option value="">-- اختر الموظف --</option>
            {employees.filter(e=>e.status==="نشط").map(e=>(
              <option key={e.id} value={e.id}>{e.name} — {fmtC(e.salary)}</option>
            ))}
          </select>
        </F>

        {/* الشهر والسنة */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <F label="شهر الراتب" required>
            <select className="form-select" value={payForm.salaryMonthIdx}
              onChange={e => setPayForm(f=>({...f, salaryMonthIdx:+e.target.value}))}>
              {ARABIC_MONTHS_LOCAL.map((name,i)=><option key={i} value={i}>{name}</option>)}
            </select>
          </F>
          <F label="السنة">
            <select className="form-select" value={payForm.salaryYear}
              onChange={e => setPayForm(f=>({...f, salaryYear:+e.target.value}))}>
              {[2023,2024,2025,2026].map(y=><option key={y}>{y}</option>)}
            </select>
          </F>
        </div>

        {/* حوافز وخصومات */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <F label="حوافز / مكافآت (ج.م)">
            <input className="form-input" type="number" min="0" value={payForm.bonus}
              onChange={e=>setPayForm(f=>({...f,bonus:e.target.value}))} placeholder="0.00" />
          </F>
          <F label="خصومات (ج.م)">
            <input className="form-input" type="number" min="0" value={payForm.deductions}
              onChange={e=>setPayForm(f=>({...f,deductions:e.target.value}))} placeholder="0.00" />
          </F>
        </div>

        {/* ── خصم السلفة العادية ── */}
        <F label="خصم سلفة عادية (ج.م)">
          <input className="form-input" type="number" min="0"
            value={payForm.loanDeduct}
            onChange={e => setPayForm(f=>({...f, loanDeduct:e.target.value}))}
            placeholder="0.00" />
          {/* label رصيد تلقائي */}
          {payForm.empId && (
            <div style={{marginTop:5,display:"flex",justifyContent:"space-between",alignItems:"center",
              padding:"5px 10px",borderRadius:7,
              background:autoLoanDeduct>0?"rgba(240,82,82,0.06)":"var(--surface2)",
              border:`1px solid ${autoLoanDeduct>0?"rgba(240,82,82,0.2)":"var(--border)"}`}}>
              <span style={{fontSize:11,color:"var(--text3)",fontWeight:700}}>
                💳 سلف {ARABIC_MONTHS_LOCAL[payForm.salaryMonthIdx]} المكتشفة
              </span>
              <span style={{fontFamily:"IBM Plex Mono",fontWeight:800,fontSize:12,
                color:autoLoanDeduct>0?"var(--red)":"var(--green)"}}>
                {autoLoanDeduct>0 ? fmtC(autoLoanDeduct) : "لا يوجد"}
              </span>
            </div>
          )}
        </F>

        {/* ── خصم السلفة المؤجلة ── */}
        <F label="خصم سلفة مؤجلة (ج.م)">
          <input className="form-input" type="number" min="0"
            value={payForm.deferredDeduct}
            onChange={e => setPayForm(f=>({...f, deferredDeduct:e.target.value}))}
            placeholder="0.00" />
          {/* label رصيد السلف المؤجلة */}
          {payForm.empId && (
            <div style={{marginTop:5,padding:"8px 10px",borderRadius:7,
              background:deferredBalance>0?"rgba(167,139,250,0.07)":"var(--surface2)",
              border:`1px solid ${deferredBalance>0?"rgba(167,139,250,0.25)":"var(--border)"}`}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:deferredBalance>0?4:0}}>
                <span style={{fontSize:11,color:"var(--text3)",fontWeight:700}}>🔄 رصيد السلف المؤجلة</span>
                <span style={{fontFamily:"IBM Plex Mono",fontWeight:800,fontSize:12,
                  color:deferredBalance>0?"var(--purple)":"var(--green)"}}>
                  {deferredBalance>0 ? fmtC(deferredBalance) : "✓ لا يوجد"}
                </span>
              </div>
              {deferredBalance>0 && autoDeferred>0 && (
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontSize:10,color:"var(--text3)"}}>القسط الشهري المقرر</span>
                  <span style={{fontFamily:"IBM Plex Mono",fontSize:11,color:"var(--purple)",fontWeight:700}}>
                    {fmtC(autoDeferred)}
                  </span>
                </div>
              )}
              {deferredBalance>0 && (
                <div style={{fontSize:10,color:"var(--purple)",marginTop:3}}>
                  ✓ سيُخصم من رصيد السلفة تلقائياً عند الإغلاق
                </div>
              )}
            </div>
          )}
        </F>

        {/* صافي المرتب preview */}
        <div style={{padding:"14px 16px",background:"rgba(31,212,160,0.07)",
          border:"1px solid rgba(31,212,160,0.2)",borderRadius:10,marginTop:8}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <div>
              <span style={{fontSize:13,fontWeight:700,color:"var(--text2)"}}>صافي المرتب</span>
              <div style={{fontSize:10,color:"var(--text3)",marginTop:2}}>
                {ARABIC_MONTHS_LOCAL[payForm.salaryMonthIdx]} {payForm.salaryYear}
              </div>
            </div>
            <span style={{fontFamily:"IBM Plex Mono",fontSize:20,color:"var(--green)",fontWeight:900}}>
              {fmtC(netPreview)}
            </span>
          </div>
          {/* breakdown تفصيلي */}
          {payForm.empId && (() => {
            const emp = employees.find(e=>e.id===payForm.empId);
            if (!emp) return null;
            const items = [
              ["الراتب الأساسي", "+", emp.salary,              "var(--accent)"],
              ...(+payForm.bonus>0      ? [["حوافز",       "+", +payForm.bonus,           "var(--green)"]] : []),
              ...(+payForm.deductions>0 ? [["خصومات",      "−", +payForm.deductions,      "var(--red)"  ]] : []),
              ...(+payForm.loanDeduct>0 ? [["خصم سلفة",    "−", +payForm.loanDeduct,      "var(--orange)"]] : []),
              ...(+payForm.deferredDeduct>0 ? [["خصم مؤجل","−", +payForm.deferredDeduct,  "var(--purple)"]] : []),
            ];
            return (
              <div style={{borderTop:"1px solid rgba(31,212,160,0.2)",paddingTop:8,display:"flex",flexDirection:"column",gap:3}}>
                {items.map(([l,s,v,c])=>(
                  <div key={l} style={{display:"flex",justifyContent:"space-between",fontSize:11}}>
                    <span style={{color:"var(--text3)"}}>{l}</span>
                    <span style={{fontFamily:"IBM Plex Mono",color:c,fontWeight:700}}>{s} {fmtC(v)}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        <div className="sp-actions">
          <button className="btn btn-primary" style={{flex:1,background:"var(--green)",border:"none"}}
            onClick={handleClosePayroll}>
            ✅ إغلاق المرتب وصرفه
          </button>
          <button className="btn btn-ghost" onClick={()=>setPayPanel(false)}>إلغاء</button>
        </div>
      </SlidePanel>

      {/* ══ Quick Add: فرع جديد ══ */}
      <QuickAddModal
        open={quickAddBranch}
        onClose={() => setQuickAddBranch(false)}
        title="إضافة فرع جديد"
        icon="🏢"
        hint="سيتم اختيار الفرع الجديد تلقائياً بعد الحفظ"
        fields={[
          { key:'name',    label:'اسم الفرع',   required:true, autoFocus:true, placeholder:'مثال: فرع المعادي' },
          { key:'city',    label:'المدينة',      placeholder:'مثال: القاهرة' },
          { key:'manager', label:'مدير الفرع',  placeholder:'اختياري' },
          { key:'phone',   label:'رقم الهاتف',  placeholder:'01X...' },
        ]}
        onSave={({ name, city, manager, phone }) => {
          const n = name.trim();
          if (!n) return false;
          const newBranch = {
            id:      'BR' + Date.now(),
            name:    n,
            city:    city    || '',
            manager: manager || '',
            phone:   phone   || '',
            address: '',
          };
          setBranches(prev => [...prev, newBranch]);
          setEmpForm(f => ({ ...f, branchId: newBranch.id }));
          setEmpErrors(v => ({ ...v, branchId: '' }));
        }}
      />
    </div>
  );
}
const HRModuleSafe = withErrorBoundary(HRModule, 'HRModule');
export default HRModuleSafe;
