// Follow the campus clock, including the visitor's time and weather choices.
export function courtHours(hour,weather){
  return hour>=19&&hour<21&&weather?.id!=='storm'&&weather?.id!=='snow'&&!(weather?.rain>.54);
}
