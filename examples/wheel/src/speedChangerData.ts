// 使用「欧几里得算法（辗转相除法）」递归计算两个非负整数的最大公约数（GCD）
// 参数：[a, b] —— 通过数组解构取出两个数字 a 和 b
const calculateGCD = ([a, b]:number[]) => {
    // 递归终止条件：当 b 为 0 时，a 即为最大公约数
    if (b === 0) {
        //console.log(a)  // 可选的调试输出：打印最终结果
        return a;
    } else {
        // 递归步骤：gcd(a, b) = gcd(b, a % b)
        // 用余数 a % b 替代 b，继续递归求解
        return calculateGCD([b, a % b]);
    }
}
/*
export const  wheelConfig = (opt={})=>{
   

  let list = []
  speedChanger.getSpeed((db)=>{
      if ( 
          Math.abs(db.ii3)>50
          // && db.gA.modul !== db.gB.modul
          //db.gA.ring<db.gB.ring 
          // Math.abs(db.ab)>0.05
      ){
          list.push(db)
      }                
  })
  
  //      return list.slice(list.length-20)
  //const wheelConfig = speedChanger.main()
  return [{wheelConfig:list.sort((a,b)=>{
      return Math.abs(b.gA.plantk)-Math.abs(a.gA.plantk)
  }).slice(list.length-20).map(v=>{return {gA:v.gA,gB:v.gB,ii:v.ii3}})}]
}*/
export type gearType = {
    sun:number,plant:number,ring:number,plantk:number,modul:number
}
export const speedChanger =  {    
    //Agear:{sun:10,plant:26,mode:0.6},
    //Bgear:{sun:11,plant:25,mode:0.6} ,
    PI2:Math.PI*2,
    getGear(hand:(g:gearType)=>void,min=17,max=40,n_p=3){
        for (let sun = min;sun<=max;sun++){
            for (let plant = sun;plant<= max;plant++){
                let ring = sun+plant*2
                if ((sun+ring)%n_p!==0)continue
                const plantk = (sun+plant)*Math.sin(Math.PI/n_p) -(plant+2) 
                if (plantk <0 )continue
                if (calculateGCD(sun>plant?[sun,plant]:[plant,sun])!==1)continue
                if (calculateGCD([ring,plant] )!==1)continue
                let modul = 0.5;
                //if (calculateGCD([ring,sun] )!==1)continue
                for (;modul<1.1;modul+=0.1 )
                    hand({sun,plant,ring,plantk,modul })
                
                   // console.log(s,p,r)
            }
        }
    },
    getSpeed(hand:Function,x = 10000,min=5,max=30){ 
        //const gearList = []
        this.getGear((gA:gearType)=>{
            const centerRA = (gA.sun+gA.plant)/2 * gA.modul

            const radSunA = this.PI2 *((gA.sun*gA.modul)/2)
            const radPlanetA = radSunA/ (gA.plant*gA.modul/2)
            const radCarrier = radSunA/ (gA.ring*gA.modul/2 )

            
            const ringAi = ( gA.ring/gA.sun)
            const plantAi = gA.plant/gA.sun

            const radCarrier_ = this.PI2/ ringAi
            const radPlanetA_= this.PI2/ plantAi
            //const k1 = gA.ring/gA.sun
            //const z1A=(gA.sun *x )/(gA.sun+gA.ring)
            this.getGear((gB:gearType)=>{
                if (gA.ring === gB.ring   )return 
                
                const  centerRB = (gB.sun+gB.plant)/2 * gB.modul
                if (centerRB != centerRA)return 

                //const radRingB_ =  (gB.ring)*radCarrier
                //const radPlanetB = - (gB.plant)*radPlanetA
                const radRingB = ((gB.ring*gB.modul/2))*radCarrier - ((gB.plant/2*gB.modul))*radPlanetA
                const radRingB_ = (gB.ring )*radCarrier_ - (gB.plant )*radPlanetA_
                if (radRingB ===0)return
                const ii3 =this.PI2/((radRingB)/(gB.ring/2*gB.modul))
                //const ii3 = radSunA/radRingB
                const ii2 =this.PI2/((radRingB_)/(gB.ring))
 
                const  gBk = (gB.ring/gB.plant) *plantAi
                const ii1 = 1/(1/ringAi-1/gBk)
                //const  gBk = (gB.ring/gB.plant) *gAk
                //const gNum =1/Math.abs(1/gAi-1/gBk)
                const xgNum = x/ii1
                hand({gA,gB,xgNum, ii1,ii3,ii2,radCarrier,radCarrier_ })
            },min,max)
        },min,max)
    },
    main(){
       
        let list:any[] = []
        this.getSpeed((db:any)=>{

            if ( 
                Math.abs(db.ii3)>50
               // && db.gA.modul !== db.gB.modul
                //db.gA.ring<db.gB.ring 
                // Math.abs(db.ab)>0.05
            ){
                list.push(db)
 
            }                

        })
        list.sort((a,b)=>{
            return Math.abs(b.gA.plantk)-Math.abs(a.gA.plantk)
        })
        return list.slice(list.length-20)
        list.slice(list.length-20).forEach(v=>{
            console.log(v.gA.sun,v.gA.plant,v.gA.ring,v.gA.modul,
                v.gB.sun,v.gB.plant,v.gB.ring,v.gB.modul,v.gA.plantk,
                 v.ii1,v.ii2,v.ii3,v.xgNum  )
        })
        /*
        const gearList = []
        const x = 10000
        this.getGear(g=>{gearList.push(g)})
        const contact = [0,0,0,0,0]
        let maxNum = 0
        let minNum = 300
        let minRing = 100
        gearList.forEach((gA,i)=>{
            
            //let I = i+1
            //if (I===gearList.length){
            //    return
            //}
            //if (gA.ring >100)return;
            const centerRA = (gA.sun+gA.plant)/2
            const gAi = (1+ gA.ring/gA.sun)
            const gAk = gA.plant/gA.sun
            gearList.slice(i+1).forEach((gB)=>{
                //if (gB.ring>100)return;
                const  centerRB = (gB.sun+gB.plant)/2
                if (centerRB != centerRA)return

                const  gBk = (gB.ring/gB.plant) *gAk
                const gNum = 1/Math.abs(1/gAi-1/gBk)
                //const gNum2 =   (gB.ring/gB.plant) *gAk
                contact[0]++
                const xgNum = x/gNum
                 
                if (gNum && xgNum && xgNum<300  && xgNum > 50 ){
                    if (maxNum<xgNum){
                        maxNum = xgNum
                        contact[2] = {gA,gB,xgNum,centerRB , centerRA}
                    }
                    if (minNum>xgNum){
                        minNum = xgNum
                        contact[3] ={gA,gB,xgNum,centerRB , centerRA}
                    }
                    if (minRing >gA.ring){
                        minRing = gA.ring
                        contact[4] ={gA,gB,xgNum,centerRB , centerRA}
                    }
                    
                    //contact[3] = Math.min(contact[3],xgNum)
                    const tmpa = (gB.plant/gB.sun) * (gA.ring/gA.plant)
                    const tmpb = (1+ gB.ring/gB.sun)
                    const gNumB =1/ Math.abs(1/tmpa - 1/ tmpb)
                    //if (gB.ring>gA.ring){                        
                        console.log(gA,gB,gNum,gNumB )
                        //console.log((gB.ring/gB.plant) ,gAk,gBk)
                        //console.log( (gA.ring/gA.plant),(gB.plant/gB.sun),tmpa)
                        
                    //}
                }
                
                
            })
            
        })
         

        console.log(contact)
        const c = contact[4]
        this.wheel.init([c.gA.sun,c.gA.plant,0.6],[c.gB.sun,c.gB.plant,0.6])
       //this.wheel.init()
        return [this.wheel.plantGearNew(0.1)]
        */
    }
}
//speedChanger.main()