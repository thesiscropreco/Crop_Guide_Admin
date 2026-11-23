import React from "react";

export default function ContentCards(props) {
    return(
        <>
              <div className="usercontent-card">
                                            <div className="usercontent-card-content">
                                                <div className="usercontent-card-image">
                                                    <img src={props.image} alt="" />
                                                </div>
                                                <div className="usercontent-card-description">
                                                    <h3>{props.Name}</h3>
                                                    <div className="usercontent-card-button">
                                                     <button>View</button>
                                                </div>
                                                </div>
                                               
                                            </div>
                                        </div>
        </>
    )

}