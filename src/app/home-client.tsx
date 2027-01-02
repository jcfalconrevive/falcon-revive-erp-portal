"use client";

import { useEffect, useMemo, useState } from "react";

type Row = { id: string; name: string; detail: string; status: string; amount?: string; sales?: string; technician?: string; elapsedSeconds?: number; startedAt?: number; phone?: string; customerId?: string; owner?: string; make?: string; model?: string; year?: string; plate?: string; category?: string; quotationReferences?: string[]; jobOrderId?: string };
type NavItem = readonly [id: string, label: string, icon: string];
const nav: { group: string; items: NavItem[] }[] = [
  { group: "Overview", items: [["dashboard","Dashboard","▦"]] },
  { group: "Workshop", items: [["customers","Customers","♙"],["vehicles","Vehicles","▱"],["estimators","Smart Estimator","⌁"],["jobs","Job Orders","⚒"],["history","Job History","◷"],["quotations","Quotations","▤"]] },
  { group: "Finance", items: [["invoices","Invoices & Payments","▧"],["expenses","Expenses","↘"],["accounting","Accounting","◎"],["inventory","Inventory Stocks","▣"]] },
  { group: "People & Insights", items: [["staff","Staff Management","♧"],["reports","Reports & Performance","▥"]] },
  { group: "System", items: [["settings","Settings","⚙"]] }
];
const emptyRows: Row[] = [];
const money = (n: number) => "AED " + n.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0,10);

function Field({label,placeholder,type="text"}:{label:string;placeholder?:string;type?:string}) {
  return <label className="field"><span>{label}</span><input type={type} placeholder={placeholder || "Enter " + label.toLowerCase()} /></label>;
}
function SelectField({label,options}:{label:string;options:string[]}) {
  return <label className="field"><span>{label}</span><select defaultValue=""><option value="" disabled>Select {label.toLowerCase()}</option>{options.map(x=><option key={x}>{x}</option>)}</select></label>;
}
function Panel({title,sub,action,children}:{title:string;sub?:string;action?:React.ReactNode;children:React.ReactNode}) {
  return <section className="panel"><div className="panel-head"><div><h3>{title}</h3>{sub&&<p>{sub}</p>}</div>{action}</div>{children}</section>;
}
function Table({headers,rows,empty="No records found. Add your first record to get started."}:{headers:string[];rows:React.ReactNode[][];empty?:string}) {
  return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.length?rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>):<tr><td colSpan={headers.length}><div className="table-empty"><span className="empty-symbol">▤</span><b>{empty}</b><small>Records will appear here when added.</small></div></td></tr>}</tbody></table></div>;
}
function Status({children}:{children:string}) { return <span className={"status " + children.toLowerCase().replaceAll(" ","-")}>{children}</span>; }

export default function HomeClient() {
  const [active,setActive]=useState("dashboard");
  const [search,setSearch]=useState("");
  const [showForm,setShowForm]=useState(false);
  const [toast,setToast]=useState("");
  const [savingJobOrder,setSavingJobOrder]=useState(false);
  const [customers,setCustomers]=useState<Row[]>(emptyRows);
  const [vehicles,setVehicles]=useState<Row[]>(emptyRows);
  const [staff,setStaff]=useState<Row[]>(emptyRows);
  const [customerName,setCustomerName]=useState("");
  const [customerPhone,setCustomerPhone]=useState("");
  const [service,setService]=useState("PDR");
  const pdrPanels=["Fender Left","Door Left","Door Rear Left","Quarter Panel Left","Fender Right","Door Right","Door Rear Right","Quarter Panel Right","Hood / Bonnet","Trunk Lid","Roof"];
  const [pdrEntries,setPdrEntries]=useState<{id:number;panel:string;dentCm:string;quantity:string;unitPrice:string}[]>([{id:1,panel:"",dentCm:"",quantity:"1",unitPrice:""}]);
  const updatePdrEntry=(id:number,key:"panel"|"dentCm"|"quantity"|"unitPrice",value:string)=>setPdrEntries(old=>old.map(row=>row.id===id?{...row,[key]:value}:row));
  const addPdrEntry=()=>setPdrEntries(old=>[...old,{id:Math.max(0,...old.map(x=>x.id))+1,panel:"",dentCm:"",quantity:"1",unitPrice:""}]);
  const removePdrEntry=(id:number)=>setPdrEntries(old=>old.length>1?old.filter(x=>x.id!==id):old);
  const [customerVehicle,setCustomerVehicle]=useState({customerName:"",contactNumber:"",email:"",vehicleType:"",make:"",model:"",year:"",plateNumber:"",salesAssigned:""});
  const customerVehicleComplete=["customerName","contactNumber","vehicleType","make","model","year","plateNumber","salesAssigned"].every(key=>customerVehicle[key as keyof typeof customerVehicle].trim().length>0);
  const updateCustomerVehicle=(key:keyof typeof customerVehicle,value:string)=>setCustomerVehicle(old=>({...old,[key]:value}));
  const [vehicleType,setVehicleType]=useState("Sedan");
  const [estItems,setEstItems]=useState<{id:number;service:string;description:string;quantity:number;unitPrice:number}[]>([]);
  const [serviceItem,setServiceItem]=useState("");
  const [serviceQuantity,setServiceQuantity]=useState("1");
  const [serviceUnitPrice,setServiceUnitPrice]=useState("");
  const [editingEstimateId,setEditingEstimateId]=useState<number|null>(null);
  const [technicianHours,setTechnicianHours]=useState("1");
  const [technicianMinutes,setTechnicianMinutes]=useState("0");
  const [discount,setDiscount]=useState("0");
  const [discountPercent,setDiscountPercent]=useState("0");
  const [paymentMode,setPaymentMode]=useState("");
  const [quotationName,setQuotationName]=useState("");
  const [quotationSequence,setQuotationSequence]=useState(1);
  const quotationYear=new Date().getFullYear();
  const quotationReference="FR-"+quotationYear+"-"+String(quotationSequence).padStart(4,"0");
  const [quotationRows,setQuotationRows]=useState<Row[]>([]);
  const [jobRows,setJobRows]=useState<Row[]>([]);
  const [jobSearch,setJobSearch]=useState("");
  const [jobClock,setJobClock]=useState(0);
  useEffect(()=>{const timer=window.setInterval(()=>setJobClock(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
  const [expenseRows,setExpenseRows]=useState<Row[]>([]);
  const [inventoryRows,setInventoryRows]=useState<Row[]>([]);
  const [invoiceRows,setInvoiceRows]=useState<Row[]>([]);
  const [recordsReady,setRecordsReady]=useState(false);
  useEffect(()=>{
    let cancelled=false;
    const apply=(saved:unknown)=>{
      if(!saved||typeof saved!=="object")return;
      const data=saved as Record<string,unknown>;
      if(Array.isArray(data.customers))setCustomers(data.customers as Row[]);
      if(Array.isArray(data.vehicles))setVehicles(data.vehicles as Row[]);
      if(Array.isArray(data.staff))setStaff(data.staff as Row[]);
      if(Array.isArray(data.quotations))setQuotationRows(data.quotations as Row[]);
      if(Array.isArray(data.jobs))setJobRows(data.jobs as Row[]);
      if(Array.isArray(data.expenses))setExpenseRows(data.expenses as Row[]);
      if(Array.isArray(data.inventory))setInventoryRows(data.inventory as Row[]);
      if(Array.isArray(data.invoices))setInvoiceRows(data.invoices as Row[]);
      const refs=[
        ...(Array.isArray(data.quotations)?data.quotations as Row[]:[]),
        ...(Array.isArray(data.jobs)?data.jobs as Row[]:[])
      ].map((r:Row)=>Number(String(r.id).match(/-(\\d{4})$/)?.[1]||0));
      if(refs.length)setQuotationSequence(Math.max(...refs)+1);
    };
    (async()=>{
      try{
        const response=await fetch("/api/erp/records",{cache:"no-store"});
        const result=await response.json();
        if(!response.ok||!result.ok) {
          const detail = result.error || result.diagnostic || ("ERP records request failed (HTTP " + response.status + ").");
          const failure = new Error(detail) as Error & { status?: number };
          failure.status = response.status;
          throw failure;
        }
        if(cancelled)return;
        if(result.payload)apply(result.payload);
        setRecordsReady(true);
      }catch(error){
        console.error("ERP initial Supabase load failed:",error);
        if(!cancelled){
          setRecordsReady(false);
          const failure = error as Error & { status?: number };
          if(failure.status===401){
            notify("Your ERP session has expired. Please sign in again.");
            window.location.assign("/login");
          }else{
            notify("Supabase connection failed: " + (failure.message || "Unknown error") + ". Local saving is disabled.");
          }
        }
      }
    })();
    return()=>{cancelled=true;};
  },[]);
  useEffect(()=>{
    if(!recordsReady)return;
    const snapshot={customers,vehicles,staff,quotations:quotationRows,jobs:jobRows,expenses:expenseRows,inventory:inventoryRows,invoices:invoiceRows};
    const timer=window.setTimeout(()=>{
      fetch("/api/erp/records",{
        method:"PUT",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify(snapshot)
      }).then(async response=>{
        const result=await response.json().catch(()=>({}));
        if(!response.ok||!result.ok)throw new Error(result.error||"Supabase save failed");
      }).catch(error=>{
        console.error(error);
        notify("Supabase save failed. Changes are not backed up locally.");
      });
    },500);
    return()=>window.clearTimeout(timer);
  },[recordsReady,customers,vehicles,staff,quotationRows,jobRows,expenseRows,inventoryRows,invoiceRows]);
  const [modalTitle,setModalTitle]=useState("");
  const [modalKind,setModalKind]=useState("");
  const [formValues,setFormValues]=useState<Record<string,string>>({});

  const activeName=nav.flatMap(g=>g.items).find(i=>i[0]===active)?.[1] || "Dashboard";
  const allItems=nav.flatMap(g=>g.items);
  const visibleNav=useMemo(()=>nav.map(g=>({...g,items:g.items.filter(i=>i[1].toLowerCase().includes(search.toLowerCase()))})).filter(g=>g.items.length),[search]);
  const notify=(s:string)=>{setToast(s);window.setTimeout(()=>setToast(""),2800)};
  const saveCurrentQuotation=async(createJob:boolean)=>{
    if(!customerVehicleComplete||!estItems.length){notify("Complete Customer & Vehicle and add at least one service.");return;}
    if(createJob&&savingJobOrder)return;
    const reference=quotationReference;
    const customerLabel=customerVehicle.customerName+" · "+customerVehicle.make+" "+customerVehicle.model+" "+customerVehicle.year+" · "+customerVehicle.plateNumber;
    const quote:Row={id:reference,name:customerVehicle.customerName,detail:customerLabel,status:createJob?"Accepted":"Draft",amount:grandTotal.toFixed(2),phone:customerVehicle.contactNumber,make:customerVehicle.make,model:customerVehicle.model,year:customerVehicle.year,plate:customerVehicle.plateNumber,category:customerVehicle.vehicleType,sales:customerVehicle.salesAssigned};

    if(!createJob){
      setQuotationRows(old=>old.some(x=>x.id===reference)?old:[...old,quote]);
      const next=quotationSequence+1;
      setQuotationSequence(next);
      notify("Pre-Quotation "+reference+" saved.");
      return;
    }

    setSavingJobOrder(true);
    try{
      const payload={
        reference,
        customer:{name:customerVehicle.customerName,phone:customerVehicle.contactNumber,email:customerVehicle.email},
        vehicle:{make:customerVehicle.make,model:customerVehicle.model,year:customerVehicle.year,plate:customerVehicle.plateNumber,bodyType:customerVehicle.vehicleType},
        salesAssigned:customerVehicle.salesAssigned,
        items:estItems.map(item=>({service:item.service,description:item.description,quantity:item.quantity,unitPrice:item.unitPrice})),
        subtotal:estimateTotal,
        discountAmount,
        vatRate,
        vatAmount:vat,
        totalAmount:grandTotal,
        estimatedSeconds:(Math.max(0,Number(technicianHours)||0)*3600)+(Math.max(0,Number(technicianMinutes)||0)*60)
      };
      const response=await fetch("/api/erp/records",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok||!result.ok||!result.record)throw new Error(result.error||"Database could not create the job order.");
      const record=result.record;
      const customerId=String(record.customerId);
      const vehicleId=String(record.vehicleId);
      const jobOrderId=String(record.jobOrderId);
      const invoiceNumber=String(record.invoiceNumber||("DRAFT-"+reference));

      setQuotationRows(old=>old.some(x=>x.id===reference)?old.map(x=>x.id===reference?quote:x):[...old,quote]);
      setCustomers(old=>{
        const index=old.findIndex(x=>x.id===customerId);
        const current=index>=0?old[index]:undefined;
        const refs=Array.from(new Set([...(current?.quotationReferences||[]),reference]));
        const row:Row={id:customerId,name:customerVehicle.customerName,detail:customerVehicle.contactNumber,status:"Active",phone:customerVehicle.contactNumber,quotationReferences:refs};
        return index>=0?old.map((x,i)=>i===index?{...x,...row}:x):[...old,row];
      });
      setVehicles(old=>{
        const index=old.findIndex(x=>x.id===vehicleId);
        const current=index>=0?old[index]:undefined;
        const refs=Array.from(new Set([...(current?.quotationReferences||[]),reference]));
        const row:Row={id:vehicleId,name:[customerVehicle.make,customerVehicle.model].filter(Boolean).join(" "),detail:customerVehicle.plateNumber+" · "+customerVehicle.year,status:"Active",owner:customerVehicle.customerName,customerId,make:customerVehicle.make,model:customerVehicle.model,year:customerVehicle.year,plate:customerVehicle.plateNumber,category:customerVehicle.vehicleType,quotationReferences:refs};
        return index>=0?old.map((x,i)=>i===index?{...x,...row}:x):[...old,row];
      });
      setJobRows(old=>{
        const row:Row={id:reference,name:customerLabel,detail:estItems.map(x=>x.service+" · "+x.description).join(", "),sales:customerVehicle.salesAssigned,technician:"",status:"Open",amount:grandTotal.toFixed(2),elapsedSeconds:0};
        return old.some(x=>x.id===reference)?old.map(x=>x.id===reference?{...x,...row}:x):[...old,row];
      });
      setInvoiceRows(old=>{
        const row:Row={id:invoiceNumber,name:customerVehicle.customerName,detail:today(),status:"Draft",amount:grandTotal.toFixed(2),jobOrderId};
        return old.some(x=>x.id===invoiceNumber)?old.map(x=>x.id===invoiceNumber?{...x,...row}:x):[...old,row];
      });

      const next=quotationSequence+1;
      setQuotationSequence(next);
      setCustomerVehicle({customerName:"",contactNumber:"",email:"",vehicleType:"",make:"",model:"",year:"",plateNumber:"",salesAssigned:""});
      setService("PDR");setPdrEntries([{id:Date.now(),panel:"",dentCm:"",quantity:"1",unitPrice:""}]);
      setEstItems([]);setServiceItem("");setServiceQuantity("1");setServiceUnitPrice("");setEditingEstimateId(null);
      setTechnicianHours("1");setTechnicianMinutes("0");setDiscount("0");setDiscountPercent("0");setPaymentMode("");setQuotationName("");
      setActive("jobs");
      notify("Job Order "+reference+" created. Customer, vehicle, quotation and draft invoice are connected. New quotation "+("FR-"+quotationYear+"-"+String(next).padStart(4,"0"))+" is ready.");
    }catch(error){
      console.error(error);
      notify(error instanceof Error?("Job Order not created: "+error.message):"Job Order could not be saved. Please try again.");
    }finally{
      setSavingJobOrder(false);
    }
  };
  const openForm=(kind:string,title:string)=>{setModalKind(kind);setModalTitle(title);setFormValues({});setShowForm(true)};
  const saveGeneric=()=>{
    const v=formValues;
    if(modalKind==="customer" && v.name) setCustomers(old=>[...old,{id:"CUS-"+String(old.length+1).padStart(4,"0"),name:v.name,detail:v.phone||v.email||"—",status:"Active"}]);
    if(modalKind==="vehicle" && v.plate) setVehicles(old=>[...old,{id:"VEH-"+String(old.length+1).padStart(4,"0"),name:v.make+" "+v.model,detail:v.plate+" · "+(v.year||""),status:"Active"}]);
    if(modalKind==="staff" && v.name) setStaff(old=>[...old,{id:"STF-"+String(old.length+1).padStart(3,"0"),name:v.name,detail:v.department||"—",status:"Active"}]);
    if(modalKind==="expense" && v.description) setExpenseRows(old=>[...old,{id:"EXP-"+String(old.length+1).padStart(4,"0"),name:v.description,detail:v.category||"General",status:"Recorded",amount:v.amount||"0"}]);
    if(modalKind==="inventory" && v.item) setInventoryRows(old=>[...old,{id:"INV-"+String(old.length+1).padStart(4,"0"),name:v.item,detail:v.sku||"—",status:"In Stock",amount:v.quantity||"0"}]);
    if(modalKind==="invoice" && v.customer) setInvoiceRows(old=>[...old,{id:"FRI-"+String(old.length+1).padStart(4,"0"),name:v.customer,detail:v.due||today(),status:"Unpaid",amount:v.amount||"0"}]);
    if(modalKind==="quotation" && v.customer) setQuotationRows(old=>[...old,{id:"FR-"+today().replaceAll("-","")+"-"+String(old.length+1).padStart(2,"0"),name:v.customer,detail:v.vehicle||"—",status:"Draft",amount:v.amount||"0"}]);
    if(modalKind==="job" && v.customer) setJobRows(old=>[...old,{id:"FR-JO-"+String(old.length+1).padStart(4,"0"),name:v.customer+" · "+(v.vehicle||"Vehicle pending"),detail:v.technician||"Unassigned",status:"Open"}]);
    setShowForm(false);notify("Record saved on this device.");
  };
  const addEstimate=()=>{
    if(service==="PDR"){
      const valid=pdrEntries.filter(x=>x.panel&&Number(x.dentCm)>0&&Number(x.unitPrice)>=0&&x.unitPrice!=="");
      if(!valid.length){notify("Select a PDR panel and enter dent cm and unit price.");return;}
      setEstItems(old=>editingEstimateId!==null?old.map(item=>item.id===editingEstimateId?{...item,service:"PDR",description:valid[0].panel+" · "+valid[0].dentCm+" cm dent",quantity:Number(valid[0].quantity)||1,unitPrice:Number(valid[0].unitPrice)||0}:item):[...old,...valid.map(x=>({id:Date.now()+x.id,service:"PDR",description:x.panel+" · "+x.dentCm+" cm dent",quantity:Number(x.quantity)||1,unitPrice:Number(x.unitPrice)||0}))]);
    } else {
      if(!serviceItem||!serviceUnitPrice||Number(serviceQuantity)<1){notify("Select a service item and enter quantity and unit price.");return;}
      const item={id:editingEstimateId??Date.now(),service,description:serviceItem,quantity:Number(serviceQuantity)||1,unitPrice:Number(serviceUnitPrice)||0};
      setEstItems(old=>editingEstimateId!==null?old.map(x=>x.id===editingEstimateId?item:x):[...old,item]);
    }
    setEditingEstimateId(null);setServiceItem("");setServiceQuantity("1");setServiceUnitPrice("");
    setPdrEntries([{id:Date.now(),panel:"",dentCm:"",quantity:"1",unitPrice:""}]);
    notify("Service saved to combined estimate.");
  };
  const editEstimate=(item:{id:number;service:string;description:string;quantity:number;unitPrice:number})=>{
    setService(item.service);setEditingEstimateId(item.id);
    if(item.service==="PDR"){const [panel,...rest]=item.description.split(" · ");setPdrEntries([{id:Date.now(),panel,dentCm:(rest.join(" ").match(/[\\d.]+/)||[""])[0],quantity:String(item.quantity),unitPrice:String(item.unitPrice)}]);}
    else {setServiceItem(item.description);setServiceQuantity(String(item.quantity));setServiceUnitPrice(String(item.unitPrice));}
    notify("Editing selected service. Save to total to apply changes.");
  };
  const removeEstimate=(id:number)=>{setEstItems(old=>old.filter(x=>x.id!==id));if(editingEstimateId===id)setEditingEstimateId(null);};
  const estimateTotal=estItems.reduce((n,item)=>n+item.quantity*item.unitPrice,0);
  const discountAmount=Math.min(estimateTotal,Math.max(0,Number(discount)||0)+(estimateTotal*Math.min(100,Math.max(0,Number(discountPercent)||0))/100));
  const discounted=Math.max(0,estimateTotal-discountAmount);
  const paymentFee=0;
  const paymentVatRate:Record<string,number>={"Card":5,"Tabby Card":5,"Tabby Link":10,"Tamara Card":5,"Tamara Link":10};
  const vatRate=paymentVatRate[paymentMode]||0;
  const vat=discounted*vatRate/100;
  const grandTotal=discounted+paymentFee+vat;
  const pdrTotal=estItems.filter(x=>x.service==="PDR").reduce((n,x)=>n+x.quantity*x.unitPrice,0);
  const paintingTotal=estItems.filter(x=>x.service==="Painting").reduce((n,x)=>n+x.quantity*x.unitPrice,0);
  const polishingTotal=estItems.filter(x=>x.service==="Polishing").reduce((n,x)=>n+x.quantity*x.unitPrice,0);

  const headerActions=null;

  const renderContent=()=>{
    if(active==="dashboard") return <>
      <div className="welcome-row"><div><h1>Good day, Admin</h1><p>Here’s your workshop overview. Start adding records to populate your dashboard.</p></div><div className="date-chip">◷ &nbsp;{new Intl.DateTimeFormat("en-AE",{dateStyle:"full"}).format(new Date())}</div></div>
      <div className="section-title"><div><h2>Business Overview</h2><p>Summary of workshop operations and finance</p></div><span className="neutral-tag">All branches</span></div>
      <div className="stats-grid">{[
        {label:"Customers",value:String(customers.length),note:"Registered customer profiles",icon:"♙"},
        {label:"Vehicles",value:String(vehicles.length),note:"Registered vehicles",icon:"▱"},
        {label:"Active Job Orders",value:String(jobRows.filter(x=>["Open","In Progress","On Hold"].includes(x.status)).length),note:"Open, in process and on hold",icon:"⚒"},
        {label:"Completed Job History",value:String(jobRows.filter(x=>x.status==="Completed").length),note:"Completed workshop jobs",icon:"◷"},
        {label:"Incomplete Jobs",value:String(jobRows.filter(x=>["Open","In Progress","On Hold"].includes(x.status)).length),note:"Jobs not yet completed",icon:"⌛"},
        {label:"Total Invoiced",value:money(invoiceRows.filter(x=>x.status!=="Draft"&&x.status!=="Cancelled").reduce((a,x)=>a+Number(x.amount||0),0)),note:"Issued invoices only",icon:"▤"},
        {label:"Outstanding",value:money(invoiceRows.filter(x=>["Unpaid","Partially Paid","Overdue"].includes(x.status)).reduce((a,x)=>a+Number(x.amount||0),0)),note:"Unpaid invoice balances",icon:"▧"},
        {label:"Expenses",value:money(expenseRows.reduce((a,x)=>a+Number(x.amount||0),0)),note:"Recorded outgoing money",icon:"↘"},
        {label:"Inventory Items",value:String(inventoryRows.length),note:"Registered stock items",icon:"▣"}
      ].map(x=><div className="stat-card" key={x.label}><div className="stat-top"><span>{x.label}</span><span className="stat-icon">{x.icon}</span></div><div className="stat-value">{x.value}</div><div className="stat-note">{x.note}</div></div>)}</div>
      <div className="dashboard-grid"><Panel title="Workshop Activity" sub="Job order status summary"><div className="activity-list">{["Open","In Progress","On Hold","Completed"].map(s=><div key={s}><span><i className={"legend "+s.toLowerCase().replace(" ","-")}/>{s}</span><b>{jobRows.filter(x=>x.status===s).length}</b></div>)}</div></Panel><Panel title="Quick Actions" sub="Common tasks and shortcuts"><div className="quick-actions">{[["customers","♙","Add Customer","Register a customer profile"],["estimators","⌁","New Estimate","Prepare a service estimate"],["quotations","▤","Create Quotation","Prepare a customer quotation"],["jobs","⚒","Create Job Order","Open a workshop job"]].map(x=><button key={x[0]} onClick={()=>setActive(x[0])}><span>{x[1]}</span><div><strong>{x[2]}</strong><small>{x[3]}</small></div><b>→</b></button>)}</div></Panel></div>
      <Panel title="Recent Activity" sub="Latest records across your workshop"><Table headers={["Reference","Activity","Date","Status"]} rows={[...quotationRows.slice(-3).map(x=>[x.id,"Quotation · "+x.name,today(),x.status]),...jobRows.slice(-3).map(x=>[x.id,"Job order · "+x.name,today(),x.status])]} /></Panel>
    </>;
    if(active==="customers") return <><PageIntro title="Customer Management" sub="Maintain customer profiles, contact details and service history." action={headerActions}/><div className="stats-grid compact">{[{label:"Total Customers",value:customers.length},{label:"Active Customers",value:customers.filter(x=>x.status==="Active").length},{label:"New This Month",value:customers.length}].map(x=><div className="stat-card" key={x.label}><div className="stat-top">{x.label}</div><div className="stat-value">{x.value}</div></div>)}</div><Panel title="Customer Directory" sub="Customer profiles automatically updated from created quotations and job orders"><Table headers={["Customer ID","Customer Name","Contact Number","Quotation References","Status"]} rows={customers.map(x=>[x.id,x.name,x.phone||x.detail,(x.quotationReferences||[]).join(", ")||"—",<Status key={x.id+"-status"}>{x.status}</Status>])}/></Panel></>;
    if(active==="vehicles") return <><PageIntro title="Vehicle Management" sub="Vehicle profiles, customer ownership and quotation history." action={headerActions}/><Panel title="Registered Vehicles" sub="Vehicles automatically updated from created quotations and job orders"><Table headers={["Vehicle ID","Make & Model","Year","Plate Number","Customer","Quotation References"]} rows={vehicles.map(x=>[x.id,x.name,x.year||"—",x.plate||x.detail,x.owner||"—",(x.quotationReferences||[]).join(", ")||"—"])}/></Panel></>;
    if(active==="estimators") return <><div className="smart-estimator-hero"><div><small>FALCON REVIVE · WORKSPACE</small><h1>Smart Estimator</h1><p>Prepare one complete customer quotation across PDR, painting, polishing and detailing.</p></div><div className="hero-reference"><small>QUOTATION REFERENCE</small><b>{quotationReference}</b><span>AED · VAT excluded</span></div></div><div className="estimator-steps"><span><b>01</b> Customer & Vehicle</span><span><b>02</b> Service Assessment</span><span><b>03</b> Quotation Review</span><span><b>04</b> Ready to Submit</span></div><div className="estimator-customer"><Panel title="Customer & Vehicle" sub="Enter the customer and vehicle details to unlock all service estimators."><div className="customer-profile-grid"><label className="field"><span>Customer name</span><input value={customerVehicle.customerName} onChange={e=>updateCustomerVehicle("customerName",e.target.value)} placeholder="Enter customer name" required/></label><label className="field"><span>Contact number</span><input value={customerVehicle.contactNumber} onChange={e=>updateCustomerVehicle("contactNumber",e.target.value)} placeholder="+971" required/></label><label className="field"><span>Vehicle category</span><select value={customerVehicle.vehicleType} onChange={e=>updateCustomerVehicle("vehicleType",e.target.value)} required><option value="">Select vehicle type</option>{["Sedan","SUV","Coupe","Pickup","Van","Hatchback","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label className="field"><span>Make</span><input value={customerVehicle.make} onChange={e=>updateCustomerVehicle("make",e.target.value)} placeholder="e.g. Toyota" required/></label><label className="field"><span>Model</span><input value={customerVehicle.model} onChange={e=>updateCustomerVehicle("model",e.target.value)} placeholder="e.g. Camry" required/></label><label className="field"><span>Year</span><input type="number" min="1900" max="2100" value={customerVehicle.year} onChange={e=>updateCustomerVehicle("year",e.target.value)} placeholder="e.g. 2022" required/></label><label className="field"><span>Plate number</span><input value={customerVehicle.plateNumber} onChange={e=>updateCustomerVehicle("plateNumber",e.target.value)} placeholder="Dubai plate" required/></label><label className="field"><span>Sales assigned</span><input value={customerVehicle.salesAssigned} onChange={e=>updateCustomerVehicle("salesAssigned",e.target.value)} placeholder="Enter assigned sales staff" required/></label></div><div className={customerVehicleComplete?"customer-form-status complete":"customer-form-status"}>{customerVehicleComplete?"✓ Customer & vehicle details complete. You can now select a service.":"Complete all 8 fields to unlock the service estimators."}</div></Panel></div><div className="estimator-section-heading"><small>02 · SERVICE SELECTION</small><h2>Choose the work required</h2><p>Add one or more services. All selected work will be combined into My Quotation.</p></div><div className="estimator-work-cards">{[{name:"PDR",label:"PDR Smart Estimator",desc:"Paintless dent repair",count:estItems.filter(x=>x.service==="PDR").length,total:pdrTotal},{name:"Painting",label:"Painting Smart Estimator",desc:"Panel painting & refinishing",count:estItems.filter(x=>x.service==="Painting").length,total:paintingTotal},{name:"Polishing",label:"Polishing & Detailing Smart Estimator",desc:"Polishing & detailing",count:estItems.filter(x=>x.service==="Polishing").length,total:polishingTotal}].map((item,i)=><button key={item.name} type="button" disabled={!customerVehicleComplete} className={service===item.name?"estimator-work-card selected":"estimator-work-card"} onClick={()=>{if(!customerVehicleComplete)return;setService(item.name);setEditingEstimateId(null);}}><span className="estimator-work-card-top">{["⌁","◈","✧"][i]} <small>{item.count} item(s)</small></span><b>{item.label}</b><small>{item.desc}</small><strong>{money(item.total)}</strong></button>)}</div><div className="estimator-hint">{customerVehicleComplete?"Customer & Vehicle details are complete. Choose the service required.":"Service selection is locked until all Customer & Vehicle fields are completed."}</div>{customerVehicleComplete&&<Panel title={service==="PDR"?"PDR Smart Estimator":service==="Painting"?"Painting Smart Estimator":"Polishing & Detailing Smart Estimator"} sub="Select the service items, enter quantities and prices, then save them to My Quotation."><div className="estimator-service-entry">{service==="PDR"?<div className="pdr-entry-list">{pdrEntries.map((entry,index)=><div className="pdr-entry" key={entry.id}><div className="pdr-entry-heading"><b>Dent {index+1}</b>{pdrEntries.length>1&&<button type="button" className="pdr-remove" onClick={()=>removePdrEntry(entry.id)}>Remove</button>}</div><div className="form-grid"><label className="field"><span>Panel to PDR</span><select value={entry.panel} onChange={e=>updatePdrEntry(entry.id,"panel",e.target.value)}><option value="">Select vehicle panel</option>{pdrPanels.map(panel=><option key={panel} value={panel}>{panel}</option>)}</select></label>{entry.panel&&<><label className="field"><span>Dent cm</span><input type="number" min="0" step="0.1" placeholder="Enter dent size in cm" value={entry.dentCm} onChange={e=>updatePdrEntry(entry.id,"dentCm",e.target.value)}/></label><label className="field"><span>Quantity (dents)</span><input type="number" min="1" step="1" value={entry.quantity} onChange={e=>updatePdrEntry(entry.id,"quantity",e.target.value)}/></label><label className="field"><span>Unit price (AED)</span><input type="number" min="0" step="0.01" placeholder="Enter price" value={entry.unitPrice} onChange={e=>updatePdrEntry(entry.id,"unitPrice",e.target.value)}/></label></>}</div></div>)}<button type="button" className="btn secondary pdr-add" onClick={addPdrEntry}>＋ Add another dent / panel</button></div>:<div className="form-grid"><label className="field"><span>Service item</span><select value={serviceItem} onChange={e=>setServiceItem(e.target.value)}><option value="">Select service item</option>{(service==="Painting"?["Roof","Hood / Bonnet","Front Fender","Front Bumper","Front Door","Rear Door","Quarter Panel","Trunk Lid / Tailgate","Rear Bumper"]:["Polishing","Interior Detailing","Exterior Detailing","Wet Sanding","Ceramic Coating"]).map(x=><option key={x}>{x}</option>)}</select></label><label className="field"><span>Quantity</span><input type="number" min="1" value={serviceQuantity} onChange={e=>setServiceQuantity(e.target.value)}/></label><label className="field"><span>Unit price (AED)</span><input type="number" min="0" step="0.01" placeholder="Enter price" value={serviceUnitPrice} onChange={e=>setServiceUnitPrice(e.target.value)}/></label></div>}<button className="btn primary" onClick={addEstimate}>{editingEstimateId!==null?"✓ Update service":"＋ Save to total"}</button></div></Panel>}<Panel title="03 - Quotation Summary" sub="Check every punched item. Remove an incorrect item before submitting."><div className="my-quotation"><h3>My Quotation</h3><p>All selected work will be combined into one quotation.</p>{estItems.length===0?<div className="quotation-empty">No service items added yet.</div>:<div className="estimate-lines">{estItems.map(item=><div className="estimate-line" key={item.id}><div><b>{item.service}</b><span>{item.description} · Qty {item.quantity} × {money(item.unitPrice)}</span></div><strong>{money(item.quantity*item.unitPrice)}</strong><div className="estimate-actions"><button type="button" onClick={()=>{editEstimate(item);document.querySelector(".estimator-service-entry")?.scrollIntoView({behavior:"smooth",block:"center"});}}>Edit</button><button type="button" onClick={()=>removeEstimate(item.id)}>Remove</button></div></div>)}</div>}</div><div className="technician-total"><b>Total Estimated Job Duration</b><small>Combined time required by all technicians to complete the Job Order.</small><div className="form-grid"><label className="field"><span>Hours</span><input type="number" min="0" value={technicianHours} onChange={e=>setTechnicianHours(e.target.value)}/></label><label className="field"><span>Minutes</span><input type="number" min="0" max="59" value={technicianMinutes} onChange={e=>setTechnicianMinutes(e.target.value)}/></label></div><strong>Job Order total: {Number(technicianHours)||0} hr {Number(technicianMinutes)||0} min</strong></div><div className="combined-service-totals"><h3>Combined service total</h3>{[["PDR",pdrTotal,estItems.filter(x=>x.service==="PDR").length],["Painting",paintingTotal,estItems.filter(x=>x.service==="Painting").length],["Polishing",polishingTotal,estItems.filter(x=>x.service==="Polishing").length]].map(([label,total,count])=><div className="summary-row" key={label as string}><span>{label as string} ({count as number})</span><b>{money(total as number)}</b></div>)}</div><div className="discount-grid"><label className="field"><span>Discount (AED)</span><input type="number" min="0" value={discount} onChange={e=>setDiscount(e.target.value)}/></label><label className="field"><span>Discount (%)</span><input type="number" min="0" max="100" value={discountPercent} onChange={e=>setDiscountPercent(e.target.value)}/></label></div><small className="discount-note">Discount total: {money(discountAmount)} (AED {Number(discount)||0} + {Number(discountPercent)||0}% of subtotal)</small><div className="payment-section"><label className="field"><span>Select Mode of Payment</span><select value={paymentMode} onChange={e=>setPaymentMode(e.target.value)}><option value="">Select mode of payment</option>{["Cash","Bank Transfer","Card","Tabby Card","Tabby Link","Tamara Card","Tamara Link"].map(x=><option key={x}>{x}</option>)}</select></label><div className="summary-row"><span>Subtotal after discount</span><b>{money(discounted)}</b></div><div className="summary-row"><span>Payment fee</span><b>{money(paymentFee)}</b></div>{vatRate>0&&<div className="summary-row"><span>VAT ({vatRate}%)</span><b>{money(vat)}</b></div>}</div><div className="grand-total"><b>Grand Total</b><strong>{money(grandTotal)}</strong></div><div className="quotation-actions"><button className="btn primary" disabled={!customerVehicleComplete||!estItems.length} onClick={()=>saveCurrentQuotation(true)}>{savingJobOrder?"Creating Job Order…":"Create Job Order"}</button><button className="btn secondary" disabled={!estItems.length} onClick={()=>window.print()}>Print / Download PDF Quotation</button><button className="btn outline" onClick={()=>{setEstItems([]);setPdrEntries([{id:Date.now(),panel:"",dentCm:"",quantity:"1",unitPrice:""}]);setTechnicianHours("0");setTechnicianMinutes("0");setDiscount("0");setDiscountPercent("0");setPaymentMode("");setEditingEstimateId(null);setCustomerVehicle({customerName:"",contactNumber:"",email:"",vehicleType:"",make:"",model:"",year:"",plateNumber:"",salesAssigned:""});setEstItems([]);setPdrEntries([{id:Date.now(),panel:"",dentCm:"",quantity:"1",unitPrice:""}]);setService("PDR");setServiceItem("");setServiceQuantity("1");setServiceUnitPrice("");setTechnicianHours("1");setTechnicianMinutes("0");setDiscount("0");setDiscountPercent("0");setPaymentMode("");setQuotationName("");notify("New quotation "+quotationReference+" started.");}}>＋ New Quotation</button></div></Panel></>;
    if(active==="quotations") return <><PageIntro title="Quotations" sub="Create, review, print and share customer quotations." action={headerActions}/><div className="filter-row"><input placeholder="⌕ Search quotation or customer"/><select><option>All statuses</option><option>Draft</option><option>Sent</option><option>Approved</option><option>Declined</option></select><span className="neutral-tag">Number format: FR-YYYY-0001</span></div><Panel title="Quotation Register" sub="All estimates and customer offers"><Table headers={["Quotation No.","Customer","Date","Total (AED)","Status","Actions"]} rows={quotationRows.map(x=>[x.id,x.name,today(),x.amount||"0.00",<Status key={x.id+"-status"}>{x.status}</Status>,"Open · Print · Share"])}/></Panel></>;
    if(active==="jobs"||active==="history") return <><PageIntro title={active==="jobs"?"Job Order Management":"Job Order History"} sub={active==="jobs"?"Track workshop work, assigned sales, technicians and job progress.":"Review completed and cancelled workshop jobs."} action={headerActions}/><Panel title={active==="jobs"?"Workshop Job Orders":"Historical Job Orders"} sub="Job tracking and status"><div className="filter-row"><input value={jobSearch} onChange={e=>setJobSearch(e.target.value)} placeholder="⌕ Search Job No., customer, vehicle or sales..."/></div><div className="job-orders-table"><Table headers={["Job No.","Sales","Assigned Technician","Status","Timer","Actions","Print Job Order"]} rows={jobRows.filter(x=>(active==="jobs"?x.status!=="Completed":x.status==="Completed")&&[x.id,x.name,x.sales||"",x.technician||""].some(v=>v.toLowerCase().includes(jobSearch.trim().toLowerCase()))).map(x=>{const elapsed=(x.elapsedSeconds||0)+(x.startedAt&&x.status==="In Progress"?Math.max(0,Math.floor((jobClock-x.startedAt)/1000)):0);const hh=String(Math.floor(elapsed/3600)).padStart(2,"0"),mm=String(Math.floor(elapsed%3600/60)).padStart(2,"0"),ss=String(elapsed%60).padStart(2,"0");return [x.id,x.sales||"—",<input key={x.id+"-tech"} className="job-tech-input" type="text" placeholder="Type technician name" value={x.technician||""} disabled={x.status==="Completed"} onChange={e=>setJobRows(old=>old.map(j=>j.id===x.id?{...j,technician:e.target.value}:j))}/>,<Status key={x.id+"-status"}>{x.status}</Status>,hh+":"+mm+":"+ss,<div className="job-actions" key={x.id+"-actions"}>{x.status!=="Completed"&&<>{(x.status==="Open"||x.status==="On Hold")&&<button className="btn small primary" onClick={()=>setJobRows(old=>old.map(j=>j.id===x.id?{...j,status:"In Progress",startedAt:Date.now()}:j))}>{x.status==="Open"?"Proceed":"Continue"}</button>}{x.status==="In Progress"&&<button className="btn small secondary" onClick={()=>setJobRows(old=>old.map(j=>j.id===x.id?{...j,status:"On Hold",elapsedSeconds:(j.elapsedSeconds||0)+Math.max(0,Math.floor((Date.now()-(j.startedAt||Date.now()))/1000)),startedAt:undefined}:j))}>Pause</button>}<button className="btn small secondary" onClick={()=>setJobRows(old=>old.map(j=>j.id===x.id?{...j,status:"Completed",elapsedSeconds:(j.elapsedSeconds||0)+(j.status==="In Progress"?Math.max(0,Math.floor((Date.now()-(j.startedAt||Date.now()))/1000)):0),startedAt:undefined}:j))}>Finish</button></>}</div>,<button className="btn small outline" key={x.id+"-print"} onClick={()=>window.print()}>Print Job Order</button>];})}/></div></Panel><div className="note-box">Job workflow: Open → In Progress → On Hold / Completed. Completed jobs are locked from further timer actions.</div></>;
    if(active==="inventory") return <><PageIntro title="Inventory Management" sub="Monitor materials, spare parts, stock movements and balances." action={headerActions}/><div className="stats-grid compact">{[{label:"Inventory Items",value:inventoryRows.length},{label:"Low Stock",value:0},{label:"Stock Value",value:money(0)}].map(x=><div className="stat-card" key={x.label}><div className="stat-top">{x.label}</div><div className="stat-value">{x.value}</div></div>)}</div><Panel title="Inventory Register" sub="Parts and consumables"><Table headers={["Item Code","Item / Material","On Hand","Stock Status","Actions"]} rows={inventoryRows.map(x=>[x.id,x.name,x.amount||"0",<Status key={x.id+"-status"}>In Stock</Status>,"View · Stock In · Stock Out"])}/></Panel></>;
    if(active==="invoices") return <><PageIntro title="Invoices & Payments" sub="Issue invoices, record collections and monitor outstanding balances." action={headerActions}/><div className="stats-grid compact">{[{label:"Total Invoiced",value:money(invoiceRows.filter(x=>x.status!=="Draft"&&x.status!=="Cancelled").reduce((a,x)=>a+Number(x.amount||0),0))},{label:"Draft Invoices",value:String(invoiceRows.filter(x=>x.status==="Draft").length)},{label:"Outstanding",value:money(invoiceRows.filter(x=>["Unpaid","Partially Paid","Overdue"].includes(x.status)).reduce((a,x)=>a+Number(x.amount||0),0))}].map(x=><div className="stat-card" key={x.label}><div className="stat-top">{x.label}</div><div className="stat-value">{x.value}</div></div>)}</div><Panel title="Invoice Register" sub="Draft invoices are created from job orders and must be issued after final job confirmation."><Table headers={["Invoice No.","Customer","Due Date","Amount (AED)","Status","Actions"]} rows={invoiceRows.map(x=>[x.id,x.name,x.detail,x.amount||"0",<Status key={x.id+"-status"}>{x.status}</Status>,"View · Record Payment"])}/></Panel></>;
    if(active==="expenses") return <><PageIntro title="Expense Management" sub="Record operating costs and track spending by category." action={headerActions}/><div className="stats-grid compact"><div className="stat-card"><div className="stat-top">Recorded Expenses</div><div className="stat-value">{expenseRows.length}</div></div><div className="stat-card"><div className="stat-top">Total Expenses</div><div className="stat-value">{money(expenseRows.reduce((a,x)=>a+Number(x.amount||0),0))}</div></div></div><Panel title="Expense Register" sub="All recorded expenses"><Table headers={["Expense ID","Description","Category","Amount (AED)","Status"]} rows={expenseRows.map(x=>[x.id,x.name,x.detail,x.amount||"0",<Status key={x.id+"-status"}>{x.status}</Status>])}/></Panel></>;
    if(active==="accounting") return <><PageIntro title="Accounting & Finance" sub="Financial position, account balances and journal activity." action={<button className="btn secondary" onClick={()=>notify("Financial reports will be available after accounting setup.")}>↓ Financial Reports</button>}/><div className="stats-grid">{[{label:"Total Income",value:money(0),note:"Posted income"},{label:"Total Expenses",value:money(expenseRows.reduce((a,x)=>a+Number(x.amount||0),0)),note:"Recorded expenses"},{label:"Net Position",value:money(-expenseRows.reduce((a,x)=>a+Number(x.amount||0),0)),note:"Income less expenses"},{label:"Unposted Journals",value:"0",note:"Awaiting posting"}].map(x=><div className="stat-card" key={x.label}><div className="stat-top">{x.label}</div><div className="stat-value">{x.value}</div><div className="stat-note">{x.note}</div></div>)}</div><div className="dashboard-grid"><Panel title="Chart of Accounts" sub="Account groups"><Table headers={["Account Code","Account Name","Type","Balance"]} rows={[]}/></Panel><Panel title="Journal Entries" sub="Manual and system journals"><Table headers={["Journal No.","Date","Description","Status"]} rows={[]}/></Panel></div></>;
    if(active==="staff") return <><PageIntro title="Staff Management" sub="Manage employee profiles, departments and assigned roles." action={headerActions}/><Panel title="Employee Directory" sub="Staff profiles and department assignments"><Table headers={["Staff ID","Employee","Department","Status","Actions"]} rows={staff.map(x=>[x.id,x.name,x.detail,<Status key={x.id+"-status"}>{x.status}</Status>,"View · Edit"])}/></Panel></>;
    if(active==="reports") return <><PageIntro title="Reports & Performance" sub="Review sales, service activity, staff productivity and commissions." action={<button className="btn secondary" onClick={()=>notify("Report export will be available after data integration.")}>↓ Export Report</button>}/><div className="stats-grid">{[{label:"Confirmed Sales",value:money(0),note:"Admin and customer confirmed"},{label:"Monthly Target",value:money(5000),note:"Configurable target"},{label:"Jobs Completed",value:jobRows.filter(x=>x.status==="Completed").length,note:"Workshop output"},{label:"Staff Members",value:staff.length,note:"Active staff profiles"}].map(x=><div className="stat-card" key={x.label}><div className="stat-top">{x.label}</div><div className="stat-value">{x.value}</div><div className="stat-note">{x.note}</div></div>)}</div><div className="dashboard-grid"><Panel title="Sales Performance" sub="Monthly confirmed sales"><div className="chart-placeholder"><span>▥</span><b>No sales data yet</b><small>Performance chart will populate when sales are recorded.</small></div></Panel><Panel title="Staff Leaderboard" sub="Commission and target performance"><Table headers={["Rank","Staff","Confirmed Sales","Commission"]} rows={[]}/></Panel></div></>;
    return <><PageIntro title="System Settings" sub="Configure company details, document numbering, tax and application preferences."/><div className="settings-grid"><Panel title="Company Profile" sub="Business identity on documents"><div className="form-grid"><Field label="Company name" placeholder="Falcon Revive Auto Denting & Painting LLC"/><Field label="TRN" placeholder="Tax registration number"/><Field label="Phone" placeholder="+971"/><Field label="Email" placeholder="company email"/><Field label="Address" placeholder="Dubai, UAE"/><Field label="Currency" placeholder="AED"/></div><button className="btn primary" onClick={()=>notify("Settings saved.")}>Save Company Profile</button></Panel><Panel title="Quotation & Tax Settings" sub="Document numbering and tax defaults"><div className="form-grid"><Field label="Quotation prefix" placeholder="FR"/><Field label="Next sequence" placeholder="01"/><Field label="VAT rate (%)" placeholder="5"/><SelectField label="Default validity" options={["7 days","14 days","30 days"]}/></div><button className="btn primary" onClick={()=>notify("Settings saved for preview only.")}>Save Preferences</button></Panel><Panel title="System Preferences" sub="Portal configuration"><div className="settings-options">{["Enable activity log","Require approval before confirming sales","Lock completed job orders","Enable WhatsApp sharing","Use 24-hour job timers"].map((x,i)=><label key={x}><span>{x}</span><input type="checkbox" defaultChecked={i!==1}/></label>)}</div></Panel></div></>;
  };

  return <main className="app-shell"><aside className="sidebar"><div className="brand"><div className="brand-mark">FR</div><div><strong>FALCON REVIVE</strong><span>ERP PORTAL</span></div></div><div className="workspace-label">WORKSPACE</div><div className="nav-search"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Find a module..."/></div><nav className="navigation">{visibleNav.map(g=><div className="nav-group" key={g.group}><div className="nav-heading">{g.group}</div>{g.items.map(item=><button key={item[0]} className={active===item[0]?"nav-item active":"nav-item"} onClick={()=>setActive(item[0])}><span className="nav-icon">{item[2]}</span><span>{item[1]}</span></button>)}</div>)}</nav><div className="sidebar-bottom"><i className="status-dot"/> Workspace active <span className="version">v1.0</span></div></aside>
  <section className="main-area"><header className="topbar"><div className="breadcrumb">Falcon Revive <span>/</span> {activeName}</div><div className="top-actions"><button className="help-button" onClick={()=>notify("Records are currently saved in this browser on this device.")}>?</button><div className="avatar">FR</div></div></header><div className="page-content">{active!=="dashboard"&&active!=="settings"&&active!=="estimators"&&active!=="accounting"&&active!=="reports"&&<div className="page-toolbar"><div>{headerActions}</div></div>}{renderContent()}<footer>© {new Date().getFullYear()} Falcon Revive Auto Denting &amp; Painting LLC <span>Internal ERP workspace</span></footer></div></section>
  {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false)}}><div className="modal"><div className="modal-head"><div><div className="eyebrow">NEW RECORD</div><h2>{modalTitle}</h2></div><button className="close-button" onClick={()=>setShowForm(false)}>×</button></div><div className="modal-fields">{(modalKind==="customer"?[["name","Customer name"],["phone","Contact number"],["email","Email address"],["address","Address"]]:modalKind==="vehicle"?[["make","Make"],["model","Model"],["year","Year"],["plate","Plate number"],["customer","Customer name"]]:modalKind==="staff"?[["name","Employee name"],["department","Department"],["role","Position"],["phone","Contact number"]]:modalKind==="expense"?[["description","Description"],["category","Category"],["amount","Amount (AED)"],["date","Date"]]:modalKind==="inventory"?[["item","Item name"],["sku","Item code"],["quantity","Opening quantity"],["cost","Unit cost (AED)"]]:modalKind==="invoice"?[["customer","Customer name"],["amount","Amount (AED)"],["due","Due date"]]:modalKind==="quotation"?[["customer","Customer name"],["vehicle","Vehicle"],["amount","Quotation total (AED)"]]:modalKind==="job"?[["customer","Customer name"],["vehicle","Vehicle / Plate"],["technician","Assigned technician"]]:[["name","Name"],["description","Description"]]).map(([key,label])=><label className="field" key={key}><span>{label}</span><input value={formValues[key]||""} onChange={e=>setFormValues(v=>({...v,[key]:e.target.value}))} placeholder={"Enter "+label.toLowerCase()} /></label>)}</div><div className="modal-actions"><button className="btn secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="btn primary" onClick={saveGeneric}>Save record</button></div><p className="helper">Records are saved in this browser on this device.</p></div></div>}
  {toast&&<div className="toast">✓ &nbsp;{toast}</div>}</main>;
}

function PageIntro({title,sub,action}:{title:string;sub:string;action?:React.ReactNode}){return <div className="module-intro"><div><h1>{title}</h1><p>{sub}</p></div>{action&&<div className="intro-actions">{action}</div>}</div>}
