
(function(){
function DCLogic(props){this.props=props||{};this.state={};}
DCLogic.prototype.setState=function(p){
  var self=this;
  this.state=Object.assign({},this.state,typeof p==='function'?p(this.state):p);
  if(this.__raf)return;
  this.__raf=requestAnimationFrame(function(){self.__raf=0;self.__render();});
};
window.DCLogic=DCLogic;

function get(scope,path){
  path=path.trim();
  if(path==='true')return true;
  if(path==='false')return false;
  var parts=path.split('.'),v=scope[parts[0]];
  for(var i=1;i<parts.length&&v!=null;i++)v=v[parts[i]];
  return v;
}
var FULL=/^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
function interp(str,scope){
  var m=str.match(FULL);
  if(m)return get(scope,m[1]);
  return str.replace(/\{\{\s*([^}]+?)\s*\}\}/g,function(_,p){var v=get(scope,p);return v==null?'':v;});
}
function truthy(v){return !!v&&v!=='false';}

function build(node,scope,out){
  if(node.nodeType===3){
    var t=node.nodeValue;
    if(!t.trim())return;
    out.push(String(interp(t.replace(/\s+/g,' '),scope)));
    return;
  }
  if(node.nodeType!==1)return;
  var tag=node.tagName.toLowerCase();
  if(tag==='sc-if'){
    if(truthy(interp(node.getAttribute('value'),scope)))kids(node,scope,out);
    return;
  }
  if(tag==='sc-for'){
    var list=interp(node.getAttribute('list'),scope)||[],as=node.getAttribute('as');
    list.forEach(function(item,idx){
      var s=Object.create(scope);s[as]=item;s[as+'Index']=idx;
      kids(node,s,out);
    });
    return;
  }
  var attrs={},ev={},props={};
  for(var i=0;i<node.attributes.length;i++){
    var n=node.attributes[i].name,v=node.attributes[i].value;
    if(v.indexOf('{{')>=0)v=interp(v,scope);
    if(/^on[a-z]+$/.test(n)&&typeof v==='function'){ev[n.slice(2)]=v;continue;}
    if(n==='checked'){props.checked=truthy(v);continue;}
    if(v===false||v==null){continue;}
    attrs[n]=String(v);
  }
  var c=[];kids(node,scope,c);
  out.push({t:tag,a:attrs,e:ev,p:props,c:c});
}
function kids(node,scope,out){for(var k=node.firstChild;k;k=k.nextSibling)build(k,scope,out);}

var SVGNS='http://www.w3.org/2000/svg';
function make(v,ns){
  if(typeof v==='string')return document.createTextNode(v);
  ns=ns||(v.t==='svg'?SVGNS:null);
  var el=ns?document.createElementNS(ns,v.t):document.createElement(v.t);
  var childNs=v.t==='foreignobject'?null:ns;
  for(var k in v.a)el.setAttribute(k,v.a[k]);
  el.__ev={};
  patchEl(el,v,childNs);
  return el;
}
function patchEl(el,v,ns){
  var cur={},i;
  for(i=0;i<el.attributes.length;i++)cur[el.attributes[i].name]=1;
  for(var k in v.a){if(el.getAttribute(k)!==v.a[k])el.setAttribute(k,v.a[k]);delete cur[k];}
  for(var r in cur)el.removeAttribute(r);
  for(var p in v.p){if(el[p]!==v.p[p])el[p]=v.p[p];}
  el.__h=v.e;
  if(!el.__ev)el.__ev={};
  for(var n in v.e){
    if(!el.__ev[n]){el.__ev[n]=1;(function(n){el.addEventListener(n,function(e){var f=el.__h&&el.__h[n];if(f)f(e);});})(n);}
  }
  patchKids(el,v.c,ns);
}
function patchKids(el,vk,ns){
  var i=0;
  for(;i<vk.length;i++){
    var v=vk[i],ex=el.childNodes[i];
    if(!ex){el.appendChild(make(v,ns));continue;}
    if(typeof v==='string'){
      if(ex.nodeType===3){if(ex.nodeValue!==v)ex.nodeValue=v;}
      else el.replaceChild(make(v,ns),ex);
    }else{
      var tn=(ex.nodeType===1)?ex.tagName.toLowerCase():'';
      if(tn===v.t||(ex.nodeType===1&&ex.localName===v.t))patchEl(ex,v,ex.namespaceURI===SVGNS?SVGNS:null);
      else el.replaceChild(make(v,ns),ex);
    }
  }
  while(el.childNodes.length>vk.length)el.removeChild(el.lastChild);
}

window.DCMount=function(Comp,root,tplHtml){
  var tpl=document.createElement('template');tpl.innerHTML=tplHtml;
  var inst=new Comp({});
  inst.__render=function(){
    var out=[];kids(tpl.content,inst.renderVals(),out);
    patchKids(root,out,null);
  };
  inst.__render();
  if(inst.componentDidMount)inst.componentDidMount();
  return inst;
};
})();
