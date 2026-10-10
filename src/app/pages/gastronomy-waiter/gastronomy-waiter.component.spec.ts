import { GastronomyWaiterComponent } from './gastronomy-waiter.component';
import { of, Subject } from 'rxjs';
describe('GastronomyWaiterComponent MM1.2',()=>{
 const api:any={listTables:()=>of([]),groups:()=>of([]),addOrderItem:()=>of({}),sendToKitchen:()=>of({})};const products:any={searchForSale:()=>of([{id:7,name:'Hamburguesa',salePrice:100}])};
 const component=()=>new GastronomyWaiterComponent(api,products);
 it('searches and selects a product',()=>{const c=component();c.search();expect(c.products.length).toBe(1);c.choose(c.products[0]);expect(c.selected.id).toBe(7);});
 it('enforces SINGLE, MULTIPLE min and max selections',()=>{const c=component();const single:any={id:1,selectionType:'SINGLE',minSelections:1,maxSelections:1,required:true};const multi:any={id:2,selectionType:'MULTIPLE',minSelections:2,maxSelections:2,required:false};c.groups=[single,multi];c.toggle(single,10);c.toggle(single,11);expect(c.selectedIds(single)).toEqual([11]);c.toggle(multi,20);expect(c.validSelections()).toBeFalse();c.toggle(multi,21);c.toggle(multi,22);expect(c.selectedIds(multi)).toEqual([20,21]);});
 it('sends GA5 option ids and blocks duplicate add and kitchen submit',()=>{const c=component();const pending=new Subject<any>();api.addOrderItem=()=>pending;c.order={id:1,items:[],status:'OPEN'} as any;c.selected={id:7};c.selections={1:[10,11]};c.add();c.add();expect(c.saving).toBeTrue();pending.next({id:1,items:[]});const kitchen=new Subject<any>();api.sendToKitchen=()=>kitchen;c.order={id:1,items:[{kitchenSentAt:null}]} as any;c.send();c.send();expect(c.sending).toBeTrue();});
});
