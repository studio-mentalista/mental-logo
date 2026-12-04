/**
 * @name         Logo
 * @description  Mentalista logo generator.
 * 
 * @version      1.2.0 | 2020-11-02
 * @created      		 2017-09-16
 * @updated      		 2024-03-24
 * 
 * @author       Bastien DIDIER <bastien@mentalista.fr>
 * @copyright    Bastien DIDIER, Mentalista 2024
 * ---------------------------------------------------------------------------------------------------
 */

import paper       from "./libs/paper_0.12.17_esm.min.js";
import { Helpers } from "./helpers.js";

export class Background {

    constructor(options = null) {

        // ========================================================
        // > CONTAINER
        // ========================================================

        this.canvas = options.canvas;

        if(! options.canvas instanceof HTMLCanvasElement)
            throw new Error("Element isn't a canvas html element");

        // ========================================================
        // > PARAMETERS
        // ========================================================

        // Shape
        this.string                = options?.string                ?? '.***.,*****,*****,.***.';
        this.shape                 =                                   this.string2shape(this.string);

        // Styles
        this.gap                   = options?.gap                   ?? { col: 88, row: 88 };
		this.margin                = options?.margin                ?? { left: this.innerLeft(), top: this.innerTop() };
		this.nbBezierMax           = options?.nbBezierMax           ?? 30;
		this.scale                 = options?.scale                 ?? 1;
		this.pointWidth            = options?.pointWidth            ?? 85;
		this.strokeWidth           = options?.strokeWidth           ?? this.pointWidth;
		this.dash                  = options?.dash                  ?? 0;
		this.smooth                = options?.smooth                ?? 0;
		this.animationSpeed        = options?.animationSpeed        ?? 2;
		this.maxDashLength         = options?.maxDashLength         ?? 2000;
		this.strokeCap             = options?.strokeCap             ?? 'square';
		this.blendMode             = options?.blendMode             ?? 'normal';
		this.color                 = options?.color                 ?? '#FFFFFF';
		this.alternateColor        = options?.alternateColor        ?? '#CCCCCC';
		this.backgroundColor       = options?.backgroundColor       ?? '#F2F2F2';
		this.isTension             = options?.isTension             ?? true;
		this.isRounded             = options?.isRounded             ?? false;
		this.isGridDisplayed       = options?.isGridDisplayed       ?? true;
		this.isLogotypeDisplayed   = options?.isLogotypeDisplayed   ?? false;
		this.isAlpha               = options?.isAlpha               ?? false;
		this.isGradient            = options?.isGradient            ?? true;
		this.isDebug               = options?.isDebug               ?? false;
		this.fontSize              = options?.fontSize              ?? 85;
		this.coordinates           = options?.coordinates           ?? this.randomData();

        // ========================================================
        // > URI
        // ========================================================

		const URIparams = JSON.parse(Helpers.getParameterByName('rawData'));

		if(URIparams) {
			for (let param in URIparams.config)
				if(typeof this[param] !== undefined)
					this[param] = URIparams.config[param];
			this.coordinates = URIparams.coordinates;
		}

        // ========================================================
        // > FONT & SHAPE
        // ========================================================

        //if(this.isLogotypeDisplayed) {
		//	this.font = new FontFace('Mentalista Grotesque', 'url("https://assets.mentalista.fr/font/mentalista-grotesque/regular/mentalista-grotesque-regular.woff2")', { style: 'normal', weight: 'normal' });
		//	this.font.load().then(font => {
		//		document.fonts.add(font);
		//		this.update();
		//	});
		//}

        this.shape = this.string2shape(this.string);

        // ========================================================
        // > EVENTS
        // ========================================================

		window.addEventListener("load",   () => this.init());
		window.addEventListener("resize", () => this.resize());
	}

	init(){

		// Set canvas stylr
		this.canvas.style.position = "fixed";
		this.canvas.style.left     = 0;
		this.canvas.style.top      = 0;
		this.canvas.style.margin   = 0;
		this.canvas.style.padding  = 0;
		this.canvas.style.width    = "100%"
		this.canvas.style.height   = "100%";

		// Set canvas background
		this.background(this.backgroundColor);

		// Setup paper.js with canvas
		paper.setup(this.canvas);
		paper.view.onFrame = (e) => {
			if(this.dash <= this.maxDashLength){
				this.dash = this.dash + this.animationSpeed;
				this.update();
			}
		};

		this.resize();

		// Optionnaliy export shape
		// const mode = Helpers.getParameterByName("export");
		// if(mode) this.export(mode);
	}

	update(params = null){

		// ========================================================
		// > OPTIONNALY UPDATE PARAMETERS
		// ========================================================

		if(params)
			for(let key in params)
				if(this[key]) this[key] = params[key];

		// ========================================================
		// > RE-DRAW GRAPHICS
		// ========================================================

		paper.project.activeLayer.removeChildren();

		/** (2) Beziers    */ this.coordinates.forEach(_bezier => this.bezier(_bezier));
		/** (3) Grid       */ if (this.isGridDisplayed) this.grid();
		/** (4) Logotype   */ //if (this.isLogotypeDisplayed) this.logotype(this.fontSize, this.color);

		paper.project.activeLayer.scale(this.scale);
		paper.view.draw();
	}

    resize(){

		this.gap         = this.resizeGap();
		this.margin.left = this.innerLeft();
		this.margin.top  = this.innerTop();

		//Update graphics
		this.update();
	}
	
	resizeGap(){
		let w = window.innerWidth,
            h = window.innerHeight;

		return {
			col: h > w ? h/this.height() : w/this.width(),
			row: h > w ? h/this.height() : w/this.width()
		}
	}

    innerLeft(){
		return (window.innerWidth - this.gap.col * this.width() )/2
	}

	innerTop(){
		return (window.innerHeight - this.gap.row * this.height() )/2;
	}

    width(){
		return Math.max(...this.shape.map( a => Math.max(...a.map(b=>b.split(',')[1])) ));
	}

	height(){
		return (this.shape.length-1)
	}

	// ========================================================
	// > GRAPHICS : GRID, LOGOTYPE, BEZIER, BACKGROUND
	// ========================================================

	grid(){
		this.shape.forEach(row => {
			row.forEach(cell =>{
				const [x,y] = cell.split(',');
				let element = new paper.Path.Rectangle({
					center    : new paper.Point(this.margin.left + this.gap.col * y, this.margin.top + this.gap.row * x ),
					size      : [this.pointWidth, this.pointWidth],
					fillColor : this.color
				});
				if(this.isRounded){
					element.smooth({ type: 'continuous' });
				}
			});
		});
	}

	//logotype(){	
	//	const logotypeMarginTop = 114;
	//
	//	let text = new paper.PointText({
	//		point: [ this.margin.left + this.gap.col * (this.width()/2), this.margin.top + this.gap.row * this.height() + logotypeMarginTop ],
	//		content: 'mentalista',
	//		fillColor: this.color,
	//		fontFamily: 'Mentalista Grotesque',
	//		fontWeight: 'normal',
	//		justification : 'center',
	//		fontSize: this.fontSize
	//	});
	//}

	bezier({p1, p2, orientation}){

		let [x1, y1] = p1.split(",");
		let [x2, y2] = p2.split(",");
	
		let handleIn, handleOut;
		
		let bezier = {
			x: y1-y2,
			y: x1-x2
		};
	
		let tension = {
			x: this.isTension ? Math.abs(bezier.x) : 1,
			y: this.isTension ? Math.abs(bezier.y) : 1
		}
		
		let handle = {
			p1: [ 0,  this.gap.row * tension.y - (this.smooth/100) * this.gap.row ],
			p2: [ 0, -this.gap.row * tension.y + (this.smooth/100) * this.gap.row ],
			p4: [ -this.gap.col * tension.x + (this.smooth/100) * this.gap.col, 0 ],
			p3: [  this.gap.col * tension.x - (this.smooth/100) * this.gap.col, 0 ]
		};
	
		if (bezier.x > 0){
			
			// Direction du bezier : <----
			if (bezier.y > 0){
	
				// Direction du bezier : monte
				handleIn = new paper.Point(orientation == 0 ? handle.p1 : handle.p3);
				handleOut = new paper.Point(orientation == 0 ? handle.p4 : handle.p2);
	
			} else if (bezier.y < 0){
				
				// Direction du bezier : descend
				handleIn = new paper.Point(orientation == 0 ? handle.p3 : handle.p2);
				handleOut = new paper.Point(orientation == 0 ? handle.p1 : handle.p4);
	
			} else if (bezier.y == 0){
				
				// Direction du bezier : static
				handleIn = null;
				handleOut = null;
			}
			
		} else if (bezier.x < 0){
			
			// Direction du bezier : ---->
			if (bezier.y > 0){
	
				// Direction du bezier : monte
				handleIn = new paper.Point(orientation == 0 ? handle.p1 : handle.p4);
				handleOut = new paper.Point(orientation == 0 ? handle.p3 : handle.p2);
	
			} else if (bezier.y < 0){
				
				// Direction du bezier : descend
				handleIn = new paper.Point(orientation == 0 ? handle.p4 : handle.p2);
				handleOut = new paper.Point(orientation == 0 ? handle.p1 : handle.p3);
	
			} else if (bezier.y == 0){
	
				// Direction du bezier : static
				handleIn = null;
				handleOut = null;
			}
	
		} else if (bezier.x == 0) {
			
			// Direction du bezier : static
			handleIn = null;
			handleOut = null;
			
		}
		
		var finalP1 = new paper.Point(
			this.margin.left+this.gap.col*parseInt(y1),
			this.margin.top+this.gap.row*parseInt(x1)
		);
		var p1_segment = new paper.Segment(finalP1, null, handleOut);
	
		var finalP2 = new paper.Point(
			this.margin.left+this.gap.col*parseInt(y2),
			this.margin.top+this.gap.row*parseInt(x2)
		);
		var p2_segment = new paper.Segment(finalP2, handleIn, null);
	
		bezier = new paper.Path(p1_segment, p2_segment);
		
		//this.alternateColor = this.randomColor();
		
		if(this.isGradient){
			bezier.strokeColor = {
				gradient: {
					stops: [this.alternateColor, this.color]
				},
				origin: finalP1,
				destination: finalP2
			};	
		} else {
			bezier.strokeColor = this.alternateColor;
		}
		
		
		if(this.isAlpha){
			bezier.strokeColor.gradient.stops[0].color.alpha = 0.0;	
		}
	
		bezier.blendMode = this.blendMode;
	
		bezier.strokeWidth = this.strokeWidth*this.scale;
		bezier.strokeCap = this.isRounded ? 'round' : 'square';
		
		if(this.dash < this.maxDashLength){
			bezier.dashArray = [this.dash, this.maxDashLength];	
		}

		if(this.isDebug){
			bezier.fullySelected = true;
		}
	}

	background(color){
		this.backgroundColor = color;
		this.canvas.style.backgroundColor = this.backgroundColor;
	}

    randomData(){
		const ndBezier = Math.floor(Math.random() * this.nbBezierMax) + 1
		let coordinates = new Array();
		for(var i=0; i<ndBezier; i++){
			coordinates.push({
				p1: this.randomCoordinate(),
				p2: this.randomCoordinate(),
				orientation: Math.random() >= 0.5 ? 0 : 1
			});
		}
		return coordinates;
	}

    randomCoordinate(){
		const x = Math.floor(Math.random() * (this.height() - 0 + 1)) + 0;
		const y = Math.floor(Math.random() * ((this.shape[x].length-1) - 0 + 1)) + 0;
		return this.shape[x][y];
	}

	randomize(){
		this.pointWidth = Math.floor(Math.random() * 100) + 1;		
		this.isRounded = Math.random() >= 0.5;
		this.alternateColor = this.randomColor();
		this.color = this.randomColor();
		this.background(this.randomColor());
		this.strokeWidth = Math.floor(Math.random() * 100) + 1;
		this.coordinates = this.randomData();
		this.reset();
	}

	randomColor(){
		return '#'+(0x1000000+(Math.random())*0xffffff).toString(16).substr(1,6);
	}

    reset(){
		this.dash = 0;
		this.update();
	}

	/**
	 * Transform a string to a shape array
	 * @param   {String} string - Shape string
	 * @return  {Array}         - Shape array
	 */
    string2shape(string){
        let shape = [];
        if(/^[,*.]+$/i.test(string)){
            string.split(',').forEach((line, row) => {
                shape[row] = []; [...line].forEach((cell, col) => {
                    if(cell == '*') shape[row].push(row+','+col);
                });
            });
            return shape;
        } else {
            throw new Error("String format is incorrect");
        }
    }

	//svg(){
	//	
	//	//todo add defs tag if not present
	//	let style = document.createElement("style");
	//		style.setAttribute('type', 'text/css');
	//		style.innerHTML = '@import url("https://assets.mentalista.fr/font/?family=mentalista-grotesque");';
	//
	//	let svg = paper.project.exportSVG();
	//	    svg.children[0].appendChild(style); //defs
	//
	//	//return paper.project.exportSVG({ asString: true });
	//	return svg;
	//}

	//json(){
	//	return {
	//		config : {
	//			string              : this.string,
    //    		gap                 : this.gap,
	//			margin              : this.margin,
	//			pointWidth          : this.pointWidth,
	//			strokeWidth         : this.strokeWidth,
	//			smooth              : this.smooth,
	//			animationSpeed      : this.animationSpeed,
	//			strokeCap           : this.strokeCap,
	//			blendMode           : this.blendMode,
	//			color               : this.color,
	//			alternateColor      : this.alternateColor,
	//			backgroundColor     : this.backgroundColor,
	//			isTension           : this.isTension,
	//			isRounded           : this.isRounded,
	//			isGridDisplayed     : this.isGridDisplayed,
	//			isLogotypeDisplayed : this.isLogotypeDisplayed,
	//			isAlpha             : this.isAlpha,
	//			isGradient          : this.isGradient
	//		},
	//		coordinates: this.coordinates
	//	}
	//}

	//uri(){
	//	return encodeURIComponent(JSON.stringify(this.json()));
	//}

	//export(type = "svg"){
	//	
	//	//deactivate dashs
	//	this.dash = null;
	//	this.update();
	//
	//	let dataURL;
	//	let extension;
	//
	//	if(type == 'svg'){
	//
	//		const svg = this.svg();
	//		dataURL = 'data:image/svg+xml;base64,' + btoa(svg.outerHTML);
	//		extension = 'svg';
	//
	//	} else if(type == 'json'){
	//
	//		const json = this.json();
	//		dataURL = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(json));
	//		extension = 'json';
	//
	//	} else if(type == 'png'){
	//		
	//		dataURL = this.canvas.toDataURL("image/png");
	//		extension = 'png';
	//
	//	} else {
	//
	//		return false;
	//	
	//	}
	//
	//	const d = new Date();
	//	const filename = 'mentalista_'+d.getDate()+'-'+(d.getMonth()+1)+'-'+d.getFullYear()+'.'+extension;
	//
	//	const dl = document.createElement("a");
	//	document.body.appendChild(dl); // This line makes it work in Firefox.
	//	dl.setAttribute("href", dataURL);
	//	dl.setAttribute("download", filename);
	//	dl.click();
	//
	//	//let exportMode = this.getParameterByName('export');
	//	//if(exportMode == 'svg'){		
	//	//	const svg = this.svg();
	//	//	//document.body.innerText += svg.outerHTML;
	//	//} else if(exportMode == 'json'){
	//	//	console.log(this.json());
	//	//} else {
	//	//	this.update();
	//	//}
	//}
}