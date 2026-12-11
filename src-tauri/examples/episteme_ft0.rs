fn main() -> Result<(), Box<dyn std::error::Error>> {
    let evidence = phimadaprime::episteme::first_theorem().map_err(std::io::Error::other)?;
    println!("{}", serde_json::to_string(&evidence)?);
    Ok(())
}

